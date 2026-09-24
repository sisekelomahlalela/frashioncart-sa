-- FrashionCart S.A. Migration 014: reliable account onboarding + email outbox
--
-- Apply this after migration 013. Account and Brand ID generation happens in
-- the auth.users transaction, so it also works when Supabase email-confirmation
-- is enabled and signUp() returns no browser session.

create table if not exists public.account_email_outbox (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('customer_welcome', 'brand_welcome')),
  recipient_email text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_message_id text,
  failed_at timestamptz,
  failure_reason text
);

alter table public.account_email_outbox enable row level security;
revoke all on public.account_email_outbox from anon, authenticated;

create or replace function public.handle_new_account()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'customer');
  v_first_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), '');
  v_last_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), '');
  v_full_name text := nullif(trim(concat_ws(' ', v_first_name, v_last_name)), '');
  v_phone text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');
  v_brand_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'brand_name', '')), '');
  v_tagline text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'brand_tagline', '')), '');
  v_location text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'brand_location', '')), '');
  v_brand_id text;
  v_seller_id uuid;
  v_slug text;
begin
  if new.email is null then
    raise exception 'An email address is required';
  end if;
  if v_role not in ('customer', 'brand') then
    raise exception 'Invalid account type';
  end if;

  insert into public.profiles (id, email, full_name, phone, role)
  values (new.id, lower(new.email), v_full_name, v_phone,
          case when v_role = 'brand' then 'seller'::public.user_role else 'customer'::public.user_role end);

  if v_role = 'brand' then
    if v_brand_name is null or char_length(v_brand_name) not between 2 and 80 then
      raise exception 'A brand name between 2 and 80 characters is required';
    end if;
    loop
      v_brand_id := 'FC-BR-' || upper(encode(gen_random_bytes(6), 'hex'));
      exit when not exists (
        select 1 from public.seller_profiles where brand_public_id = v_brand_id
      );
    end loop;
    v_slug := trim(both '-' from regexp_replace(lower(v_brand_name), '[^a-z0-9]+', '-', 'g'))
      || '-' || lower(right(v_brand_id, 8));

    insert into public.seller_profiles (
      profile_id, brand_public_id, store_name, store_slug, store_description,
      business_email, business_phone, status
    ) values (
      new.id, v_brand_id, v_brand_name, v_slug, v_tagline,
      lower(new.email), v_phone, 'under_review'
    ) returning id into v_seller_id;

    insert into public.brands (seller_id, name, slug, description, country_of_origin)
    values (v_seller_id, v_brand_name, v_slug, v_tagline, coalesce(v_location, 'South Africa'));

    insert into public.account_email_outbox (event_type, recipient_email, payload)
    values ('brand_welcome', lower(new.email), jsonb_build_object(
      'firstName', coalesce(v_first_name, 'there'), 'brandName', v_brand_name,
      'brandId', v_brand_id, 'location', coalesce(v_location, 'South Africa')
    ));
  else
    insert into public.account_email_outbox (event_type, recipient_email, payload)
    values ('customer_welcome', lower(new.email), jsonb_build_object(
      'firstName', coalesce(v_first_name, 'there'), 'fullName', coalesce(v_full_name, '')
    ));
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_account();

-- The email worker updates only its own queue records through the service role.
grant select, update on public.account_email_outbox to service_role;
