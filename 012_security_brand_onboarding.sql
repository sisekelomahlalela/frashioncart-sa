-- FrashionCart S.A. Migration 012: secure brand onboarding and RPC permissions

alter type seller_status add value if not exists 'under_review';
alter table public.seller_profiles add column if not exists brand_public_id text;

create unique index if not exists idx_seller_profiles_brand_public_id
  on public.seller_profiles (brand_public_id)
  where brand_public_id is not null;

create or replace function public.create_brand_application(
  p_brand_name text,
  p_description text default null,
  p_business_email text default null,
  p_business_phone text default null,
  p_country text default 'South Africa'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_seller_id uuid;
  v_public_id text;
  v_slug text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(trim(p_brand_name)) not between 2 and 80 then raise exception 'Invalid brand name'; end if;

  select * into v_profile from public.profiles where id = auth.uid() for update;
  if v_profile.id is null then raise exception 'Profile unavailable'; end if;

  if exists (select 1 from public.seller_profiles where profile_id = auth.uid() and deleted_at is null) then
    return (select id from public.seller_profiles where profile_id = auth.uid() and deleted_at is null limit 1);
  end if;

  update public.profiles set role = 'seller', updated_at = now() where id = auth.uid();
  loop
    v_public_id := 'FC-BR-' || upper(encode(gen_random_bytes(6), 'hex'));
    exit when not exists (select 1 from public.seller_profiles where brand_public_id = v_public_id);
  end loop;
  v_slug := regexp_replace(lower(trim(p_brand_name)), '[^a-z0-9]+', '-', 'g') || '-' || lower(right(v_public_id, 8));

  insert into public.seller_profiles (
    profile_id, brand_public_id, store_name, store_slug, store_description,
    business_email, business_phone, status
  ) values (
    auth.uid(), v_public_id, trim(p_brand_name), v_slug, nullif(trim(p_description), ''),
    coalesce(nullif(trim(p_business_email), ''), v_profile.email), nullif(trim(p_business_phone), ''), 'under_review'
  ) returning id into v_seller_id;

  insert into public.brands (seller_id, name, slug, description, country_of_origin)
  values (v_seller_id, trim(p_brand_name), v_slug, nullif(trim(p_description), ''), coalesce(nullif(trim(p_country), ''), 'South Africa'));

  return v_seller_id;
end;
$$;

revoke all on function public.create_brand_application(text, text, text, text, text) from public;
grant execute on function public.create_brand_application(text, text, text, text, text) to authenticated;

create or replace function public.resolve_brand_login(p_brand_public_id text)
returns table(email text)
language sql
security definer
set search_path = public
as $$
  select p.email
  from public.seller_profiles sp
  join public.profiles p on p.id = sp.profile_id
  where upper(sp.brand_public_id) = upper(trim(p_brand_public_id))
    and sp.deleted_at is null
    and p.is_active = true;
$$;

-- This resolver is intentionally server-only. A browser must use a trusted
-- auth endpoint to exchange a Brand ID for a Supabase session.
revoke all on function public.resolve_brand_login(text) from public, anon, authenticated;

-- These functions mutate financial/order state and must never be callable by
-- an arbitrary browser session.
revoke all on function public.create_order(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.process_seller_payout(uuid, date, date) from public, anon, authenticated;
grant execute on function public.create_order(uuid, uuid, uuid, uuid, text) to service_role;
grant execute on function public.process_seller_payout(uuid, date, date) to service_role;

-- Prevent direct role escalation through the profile insert policy.
drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_customer_only" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role = 'customer');

create or replace function public.owns_approved_seller_profile(p_seller_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.seller_profiles
    where id = p_seller_id and profile_id = auth.uid() and status = 'approved' and deleted_at is null
  );
$$;

drop policy if exists "products_insert_own_store" on public.products;
create policy "products_insert_own_store" on public.products
  for insert to authenticated with check (public.owns_approved_seller_profile(seller_id));
drop policy if exists "products_update_own_or_admin" on public.products;
create policy "products_update_own_or_admin" on public.products
  for update to authenticated using (public.owns_approved_seller_profile(seller_id) or public.is_admin())
  with check (public.owns_approved_seller_profile(seller_id) or public.is_admin());
drop policy if exists "products_delete_own_or_admin" on public.products;
create policy "products_delete_own_or_admin" on public.products
  for delete to authenticated using (public.owns_approved_seller_profile(seller_id) or public.is_admin());
