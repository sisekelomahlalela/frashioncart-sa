-- Seller identity remains in auth.users/profiles. Applications are private
-- drafts; seller_profiles and public brands are created only on approval.

create table public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  application_number text not null unique default ('FC-' || upper(encode(gen_random_bytes(5), 'hex'))),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'draft' check (status in (
    'draft', 'submitted', 'under_review', 'action_required', 'approved', 'rejected', 'suspended'
  )),
  seller_type text not null check (seller_type in ('individual', 'sole_proprietor', 'company', 'other')),
  country text not null default 'South Africa',
  personal_details jsonb not null default '{}'::jsonb,
  business_details jsonb not null default '{}'::jsonb,
  store_details jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  action_required_reason text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz
);
create unique index idx_seller_applications_one_active_per_profile
  on public.seller_applications(profile_id)
  where status in ('draft', 'submitted', 'under_review', 'action_required');
create index idx_seller_applications_status_updated
  on public.seller_applications(status, updated_at desc);

create table public.seller_onboarding_field_requirements (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('personal', 'business', 'store', 'payout')),
  field_key text not null,
  seller_type text check (seller_type in ('individual', 'sole_proprietor', 'company', 'other')),
  country text,
  is_required boolean not null default false,
  help_text text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index idx_seller_field_requirements_unique
  on public.seller_onboarding_field_requirements
    (section, field_key, coalesce(seller_type, '*'), coalesce(country, '*'));

create table public.seller_document_requirements (
  id uuid primary key default gen_random_uuid(),
  document_type text not null,
  seller_type text check (seller_type in ('individual', 'sole_proprietor', 'company', 'other')),
  country text,
  is_required boolean not null default false,
  help_text text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index idx_seller_document_requirements_unique
  on public.seller_document_requirements
    (document_type, coalesce(seller_type, '*'), coalesce(country, '*'));

create table public.seller_application_payout_details (
  application_id uuid primary key references public.seller_applications(id) on delete cascade,
  payout_details_ciphertext bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.seller_application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.seller_applications(id) on delete cascade,
  document_type text not null,
  storage_path text not null unique,
  file_name text not null,
  content_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  version integer not null default 1 check (version > 0),
  status text not null default 'uploaded' check (status in (
    'uploaded', 'under_review', 'verified', 'rejected', 'expired', 'replacement_required'
  )),
  uploaded_by uuid not null references public.profiles(id),
  reviewed_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index idx_seller_application_documents_application
  on public.seller_application_documents(application_id, document_type, version desc);

create table public.seller_agreement_versions (
  id uuid primary key default gen_random_uuid(),
  agreement_type text not null,
  version text not null,
  title text not null,
  content_url text not null,
  content_hash text,
  is_required boolean not null default true,
  is_active boolean not null default false,
  effective_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (agreement_type, version)
);
create table public.seller_agreement_acceptances (
  application_id uuid not null references public.seller_applications(id) on delete cascade,
  agreement_version_id uuid not null references public.seller_agreement_versions(id),
  accepted_by uuid not null references public.profiles(id),
  accepted_at timestamptz not null default now(),
  primary key (application_id, agreement_version_id)
);

create table public.seller_application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.seller_applications(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_type text not null check (actor_type in ('seller', 'admin', 'system')),
  action text not null,
  is_seller_visible boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index idx_seller_application_events_application
  on public.seller_application_events(application_id, created_at desc);

create table public.seller_application_internal_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.seller_applications(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  note text not null check (length(trim(note)) > 0),
  created_at timestamptz not null default now()
);

create trigger seller_applications_set_updated_at before update on public.seller_applications
  for each row execute function public.set_updated_at();

alter table public.seller_applications enable row level security;
alter table public.seller_onboarding_field_requirements enable row level security;
alter table public.seller_document_requirements enable row level security;
alter table public.seller_application_payout_details enable row level security;
alter table public.seller_application_documents enable row level security;
alter table public.seller_agreement_versions enable row level security;
alter table public.seller_agreement_acceptances enable row level security;
alter table public.seller_application_events enable row level security;
alter table public.seller_application_internal_notes enable row level security;

create or replace function public.owns_seller_application(p_application_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.seller_applications
    where id = p_application_id and profile_id = auth.uid()
  );
$$;
revoke all on function public.owns_seller_application(uuid) from public;
grant execute on function public.owns_seller_application(uuid) to authenticated;

create policy seller_applications_select_owner_or_admin on public.seller_applications
  for select to authenticated using (profile_id = auth.uid() or public.is_admin());
create policy seller_field_requirements_select_active on public.seller_onboarding_field_requirements
  for select to authenticated using (is_active or public.is_admin());
create policy seller_field_requirements_admin_manage on public.seller_onboarding_field_requirements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy seller_document_requirements_select_active on public.seller_document_requirements
  for select to authenticated using (is_active or public.is_admin());
create policy seller_document_requirements_admin_manage on public.seller_document_requirements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy seller_documents_select_owner_or_admin on public.seller_application_documents
  for select to authenticated using (public.owns_seller_application(application_id) or public.is_admin());
create policy seller_documents_insert_owner_draft on public.seller_application_documents
  for insert to authenticated with check (
    uploaded_by = auth.uid()
    and public.owns_seller_application(application_id)
    and exists (select 1 from public.seller_applications a
      where a.id = application_id and a.status in ('draft', 'action_required'))
  );
create policy seller_agreement_versions_select_active on public.seller_agreement_versions
  for select to authenticated using (is_active or public.is_admin());
create policy seller_agreement_versions_admin_insert on public.seller_agreement_versions
  for insert to authenticated with check (public.is_admin());
create policy seller_agreement_acceptances_select_owner_or_admin on public.seller_agreement_acceptances
  for select to authenticated using (public.owns_seller_application(application_id) or public.is_admin());
create policy seller_application_events_select_visible_or_admin on public.seller_application_events
  for select to authenticated using (
    public.is_admin() or (is_seller_visible and public.owns_seller_application(application_id))
  );
create policy seller_application_notes_admin_select on public.seller_application_internal_notes
  for select to authenticated using (public.is_admin());

revoke all on public.seller_application_payout_details from public, anon, authenticated;

-- The existing bucket is private. Application UUID is the first folder:
-- seller-documents/{application_id}/{document_type}/{versioned_filename}
create policy seller_docs_application_read on storage.objects
  for select to authenticated using (
    bucket_id = 'seller-documents'
    and (public.owns_seller_application(((storage.foldername(name))[1])::uuid) or public.is_admin())
  );
create policy seller_docs_application_upload on storage.objects
  for insert to authenticated with check (
    bucket_id = 'seller-documents'
    and public.owns_seller_application(((storage.foldername(name))[1])::uuid)
    and exists (select 1 from public.seller_applications a
      where a.id = ((storage.foldername(name))[1])::uuid
        and a.status in ('draft', 'action_required'))
  );
create policy seller_docs_application_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'seller-documents'
    and (
      public.is_admin()
      or (public.owns_seller_application(((storage.foldername(name))[1])::uuid)
        and exists (select 1 from public.seller_applications a
          where a.id = ((storage.foldername(name))[1])::uuid
            and a.status in ('draft', 'action_required')))
    )
  );

create or replace function public.save_seller_application_draft(
  p_application_id uuid,
  p_seller_type text,
  p_country text,
  p_personal_details jsonb,
  p_business_details jsonb,
  p_store_details jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := p_application_id;
  v_profile_role text;
  v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_seller_type is null or p_seller_type not in ('individual', 'sole_proprietor', 'company', 'other') then
    raise exception 'Invalid seller type';
  end if;
  select role::text into v_profile_role from public.profiles where id = auth.uid();
  if v_profile_role not in ('customer', 'seller') then raise exception 'Profile unavailable'; end if;
  if v_id is null then
    select id into v_id from public.seller_applications
    where profile_id = auth.uid() and status in ('draft', 'action_required')
    order by updated_at desc limit 1;
  end if;
  if v_id is null then
    insert into public.seller_applications (
      profile_id, seller_type, country, personal_details, business_details, store_details
    ) values (
      auth.uid(), p_seller_type, coalesce(nullif(trim(p_country), ''), 'South Africa'),
      coalesce(p_personal_details, '{}'::jsonb), coalesce(p_business_details, '{}'::jsonb),
      coalesce(p_store_details, '{}'::jsonb)
    ) returning id into v_id;
    insert into public.seller_application_events(application_id, actor_id, actor_type, action)
    values (v_id, auth.uid(), 'seller', 'APPLICATION_CREATED');
  else
    select status into v_status from public.seller_applications
    where id = v_id and profile_id = auth.uid() for update;
    if v_status not in ('draft', 'action_required') then raise exception 'Application is not editable'; end if;
    update public.seller_applications set
      seller_type = p_seller_type,
      country = coalesce(nullif(trim(p_country), ''), 'South Africa'),
      personal_details = coalesce(p_personal_details, '{}'::jsonb),
      business_details = coalesce(p_business_details, '{}'::jsonb),
      store_details = coalesce(p_store_details, '{}'::jsonb),
      updated_at = now()
    where id = v_id and profile_id = auth.uid();
    insert into public.seller_application_events(application_id, actor_id, actor_type, action)
    values (v_id, auth.uid(), 'seller', 'APPLICATION_DRAFT_SAVED');
  end if;
  return v_id;
end;
$$;
revoke all on function public.save_seller_application_draft(uuid, text, text, jsonb, jsonb, jsonb) from public;
grant execute on function public.save_seller_application_draft(uuid, text, text, jsonb, jsonb, jsonb) to authenticated;

create or replace function public.save_seller_application_payout(
  p_application_id uuid, p_account_holder_name text, p_bank_name text,
  p_account_number text, p_account_type text, p_branch_code text,
  p_country text, p_currency text
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_key text;
  v_ciphertext bytea;
begin
  if auth.uid() is null or not public.owns_seller_application(p_application_id) then
    raise exception 'Application unavailable';
  end if;
  if not exists (select 1 from public.seller_applications
    where id = p_application_id and status in ('draft', 'action_required')) then
    raise exception 'Application is not editable';
  end if;
  if length(trim(coalesce(p_account_holder_name, ''))) = 0
    or length(trim(coalesce(p_bank_name, ''))) = 0
    or length(trim(coalesce(p_account_number, ''))) = 0 then
    raise exception 'Required payout details are missing';
  end if;
  select decrypted_secret into v_key
    from vault.decrypted_secrets where name = 'seller_payout_encryption_key' limit 1;
  if length(coalesce(v_key, '')) < 32 then
    raise exception 'Payout encryption is not configured';
  end if;
  v_ciphertext := public.pgp_sym_encrypt(jsonb_build_object(
    'account_holder_name', trim(p_account_holder_name),
    'bank_name', trim(p_bank_name),
    'account_number', trim(p_account_number),
    'account_type', nullif(trim(p_account_type), ''),
    'branch_code', nullif(trim(p_branch_code), ''),
    'country', coalesce(nullif(trim(p_country), ''), 'South Africa'),
    'currency', coalesce(nullif(trim(p_currency), ''), 'ZAR')
  )::text, v_key, 'cipher-algo=aes256');
  insert into public.seller_application_payout_details (
    application_id, payout_details_ciphertext
  ) values (p_application_id, v_ciphertext)
  on conflict (application_id) do update set
    payout_details_ciphertext = excluded.payout_details_ciphertext, updated_at = now();
  insert into public.seller_application_events(application_id, actor_id, actor_type, action, is_seller_visible)
  values (p_application_id, auth.uid(), 'seller', 'PAYOUT_DETAILS_UPDATED', false);
end;
$$;
revoke all on function public.save_seller_application_payout(uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.save_seller_application_payout(uuid, text, text, text, text, text, text, text) to authenticated;

create or replace function public.has_seller_application_payout(p_application_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and public.owns_seller_application(p_application_id)
    and exists (select 1 from public.seller_application_payout_details where application_id = p_application_id);
$$;
revoke all on function public.has_seller_application_payout(uuid) from public;
grant execute on function public.has_seller_application_payout(uuid) to authenticated;

create or replace function public.decrypt_seller_application_payout_internal(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_ciphertext bytea;
  v_key text;
begin
  select payout_details_ciphertext into v_ciphertext
    from public.seller_application_payout_details where application_id = p_application_id;
  if v_ciphertext is null then return null; end if;
  select decrypted_secret into v_key
    from vault.decrypted_secrets where name = 'seller_payout_encryption_key' limit 1;
  if length(coalesce(v_key, '')) < 32 then raise exception 'Payout encryption is not configured'; end if;
  return public.pgp_sym_decrypt(v_ciphertext, v_key)::jsonb;
end;
$$;
revoke all on function public.decrypt_seller_application_payout_internal(uuid) from public, anon, authenticated;

create or replace function public.get_seller_application_payout_admin(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
  return public.decrypt_seller_application_payout_internal(p_application_id);
end;
$$;
revoke all on function public.get_seller_application_payout_admin(uuid) from public;
grant execute on function public.get_seller_application_payout_admin(uuid) to authenticated;

create or replace function public.accept_seller_agreement(p_application_id uuid, p_agreement_version_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.owns_seller_application(p_application_id) then
    raise exception 'Application unavailable';
  end if;
  if not exists (select 1 from public.seller_applications
    where id = p_application_id and status in ('draft', 'action_required')) then
    raise exception 'Application is not editable';
  end if;
  if not exists (select 1 from public.seller_agreement_versions
    where id = p_agreement_version_id and is_active) then raise exception 'Agreement unavailable'; end if;
  insert into public.seller_agreement_acceptances(application_id, agreement_version_id, accepted_by)
  values (p_application_id, p_agreement_version_id, auth.uid()) on conflict do nothing;
  insert into public.seller_application_events(application_id, actor_id, actor_type, action, metadata)
  values (p_application_id, auth.uid(), 'seller', 'AGREEMENT_ACCEPTED',
    jsonb_build_object('agreement_version_id', p_agreement_version_id));
end;
$$;
revoke all on function public.accept_seller_agreement(uuid, uuid) from public;
grant execute on function public.accept_seller_agreement(uuid, uuid) to authenticated;

create or replace function public.publish_seller_agreement_version(
  p_agreement_type text,
  p_version text,
  p_title text,
  p_content_url text,
  p_content_hash text,
  p_is_required boolean
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
  if length(trim(p_agreement_type)) = 0 or length(trim(p_version)) = 0
    or length(trim(p_title)) = 0 or length(trim(p_content_url)) = 0 then
    raise exception 'Agreement type, version, title, and content URL are required';
  end if;
  if exists (select 1 from public.seller_agreement_versions
    where agreement_type = p_agreement_type and version = p_version) then
    raise exception 'Agreement versions are immutable; publish a new version';
  end if;
  update public.seller_agreement_versions set is_active = false
    where agreement_type = p_agreement_type and is_active;
  insert into public.seller_agreement_versions (
    agreement_type, version, title, content_url, content_hash, is_required, is_active
  ) values (
    trim(p_agreement_type), trim(p_version), trim(p_title), trim(p_content_url),
    nullif(trim(p_content_hash), ''), p_is_required, true
  ) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.publish_seller_agreement_version(text, text, text, text, text, boolean) from public;
grant execute on function public.publish_seller_agreement_version(text, text, text, text, text, boolean) to authenticated;

create or replace function public.submit_seller_application(p_application_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_app public.seller_applications;
  v_missing text;
  v_email_confirmed timestamptz;
  v_email text;
  v_full_name text;
  v_payout_details jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_app from public.seller_applications
  where id = p_application_id and profile_id = auth.uid() for update;
  if v_app.id is null then raise exception 'Application unavailable'; end if;
  if v_app.status not in ('draft', 'action_required') then raise exception 'Application cannot be submitted'; end if;
  select email_confirmed_at into v_email_confirmed from auth.users where id = auth.uid();
  if v_email_confirmed is null then raise exception 'Confirm your email before submitting'; end if;
  v_payout_details := public.decrypt_seller_application_payout_internal(v_app.id);

  if nullif(trim(v_app.personal_details ->> 'full_legal_name'), '') is null
    or nullif(trim(v_app.store_details ->> 'store_name'), '') is null then
    raise exception 'Legal name and store name are required';
  end if;

  select r.section || '.' || r.field_key into v_missing
  from public.seller_onboarding_field_requirements r
  where r.is_active and r.is_required
    and (r.seller_type is null or r.seller_type = v_app.seller_type)
    and (r.country is null or lower(r.country) = lower(v_app.country))
    and case r.section
      when 'personal' then nullif(trim(v_app.personal_details ->> r.field_key), '') is null
      when 'business' then nullif(trim(v_app.business_details ->> r.field_key), '') is null
      when 'store' then nullif(trim(v_app.store_details ->> r.field_key), '') is null
      when 'payout' then nullif(trim(v_payout_details ->> r.field_key), '') is null
      else false
    end
  limit 1;
  if v_missing is not null then raise exception 'Required application field missing: %', v_missing; end if;
  if exists (
    select 1 from public.seller_document_requirements r
    where r.is_active and r.is_required
      and (r.seller_type is null or r.seller_type = v_app.seller_type)
      and (r.country is null or lower(r.country) = lower(v_app.country))
      and not exists (select 1 from public.seller_application_documents d
        where d.application_id = v_app.id and d.document_type = r.document_type
          and d.status in ('uploaded', 'under_review', 'verified'))
  ) then raise exception 'A required document is missing'; end if;
  if exists (
    select 1 from public.seller_agreement_versions v
    where v.is_active and v.is_required
      and not exists (select 1 from public.seller_agreement_acceptances a
        where a.application_id = v_app.id and a.agreement_version_id = v.id and a.accepted_by = auth.uid())
  ) then raise exception 'Required agreements must be accepted'; end if;

  update public.seller_applications set status = 'submitted', submitted_at = now(),
    action_required_reason = null, updated_at = now() where id = v_app.id;
  insert into public.seller_application_events(application_id, actor_id, actor_type, action)
  values (v_app.id, auth.uid(), 'seller', 'APPLICATION_SUBMITTED');
  select email, full_name into v_email, v_full_name
    from public.profiles where id = auth.uid();
  insert into public.account_email_outbox(event_type, recipient_email, payload)
  values ('seller_application_received', v_email, jsonb_build_object(
    'firstName', coalesce(nullif(split_part(v_full_name, ' ', 1), ''), 'there'),
    'applicationNumber', v_app.application_number,
    'storeName', v_app.store_details ->> 'store_name'
  ));
  return v_app.application_number;
end;
$$;
revoke all on function public.submit_seller_application(uuid) from public;
grant execute on function public.submit_seller_application(uuid) to authenticated;

create or replace function public.review_seller_application(p_application_id uuid, p_action text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_app public.seller_applications;
  v_profile public.profiles;
  v_store_name text;
  v_store_slug text;
  v_seller_id uuid;
  v_brand_public_id text;
  v_next_status text;
  v_email text;
  v_full_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_action in ('request_changes', 'reject', 'suspend') and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required for this action';
  end if;
  select * into v_app from public.seller_applications where id = p_application_id for update;
  if v_app.id is null then raise exception 'Application unavailable'; end if;
  case p_action
    when 'start_review' then
      if v_app.status <> 'submitted' then raise exception 'Application is not awaiting review'; end if;
      v_next_status := 'under_review';
    when 'request_changes' then
      if v_app.status not in ('submitted', 'under_review') then raise exception 'Application cannot be returned'; end if;
      v_next_status := 'action_required';
    when 'reject' then
      if v_app.status not in ('submitted', 'under_review', 'action_required') then raise exception 'Application cannot be rejected'; end if;
      v_next_status := 'rejected';
    when 'approve' then
      if v_app.status <> 'under_review' then raise exception 'Only an application under review can be approved'; end if;
      v_next_status := 'approved';
    when 'suspend' then
      if v_app.status <> 'approved' then raise exception 'Only an approved seller can be suspended'; end if;
      v_next_status := 'suspended';
    when 'reactivate' then
      if v_app.status <> 'suspended' then raise exception 'Only a suspended seller can be reactivated'; end if;
      v_next_status := 'approved';
    else raise exception 'Invalid review action';
  end case;

  if p_action = 'approve' then
    select * into v_profile from public.profiles where id = v_app.profile_id for update;
    v_store_name := nullif(trim(v_app.store_details ->> 'store_name'), '');
    if v_store_name is null then raise exception 'Store name is required before approval'; end if;
    v_brand_public_id := 'FC-BR-' || upper(encode(gen_random_bytes(6), 'hex'));
    v_store_slug := trim(both '-' from regexp_replace(lower(v_store_name), '[^a-z0-9]+', '-', 'g'))
      || '-' || lower(right(v_brand_public_id, 8));
    insert into public.seller_profiles (
      profile_id, brand_public_id, store_name, store_slug, store_description,
      business_email, business_phone, status, approved_at, approved_by
    ) values (
      v_app.profile_id, v_brand_public_id, v_store_name, v_store_slug,
      nullif(v_app.store_details ->> 'store_description', ''), v_profile.email,
      nullif(v_app.store_details ->> 'support_phone', ''), 'approved', now(), auth.uid()
    ) returning id into v_seller_id;
    insert into public.brands (seller_id, name, slug, description, country_of_origin)
    values (v_seller_id, v_store_name, v_store_slug,
      nullif(v_app.store_details ->> 'store_description', ''), v_app.country);
    update public.profiles set role = 'seller' where id = v_app.profile_id;
  elsif p_action = 'suspend' then
    update public.seller_profiles set status = 'suspended'
    where profile_id = v_app.profile_id and deleted_at is null;
  elsif p_action = 'reactivate' then
    update public.seller_profiles set status = 'approved', approved_at = now(), approved_by = auth.uid()
    where profile_id = v_app.profile_id and deleted_at is null;
  end if;

  update public.seller_applications set status = v_next_status, reviewed_at = now(), reviewed_by = auth.uid(),
    action_required_reason = case when p_action = 'request_changes' then trim(p_reason) else null end,
    rejection_reason = case when p_action in ('reject', 'suspend') then trim(p_reason) else null end,
    approved_at = case when p_action = 'approve' then now() when p_action = 'reactivate' then approved_at else null end,
    updated_at = now() where id = v_app.id;
  insert into public.seller_application_events(application_id, actor_id, actor_type, action, metadata)
  values (v_app.id, auth.uid(), 'admin', upper('APPLICATION_' || p_action),
    jsonb_build_object('reason', nullif(trim(coalesce(p_reason, '')), '')));
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, new_data)
  values (auth.uid(), upper('APPLICATION_' || p_action), 'seller_application', v_app.id,
    jsonb_build_object('status', v_next_status));
  select email, full_name into v_email, v_full_name
    from public.profiles where id = v_app.profile_id;
  insert into public.account_email_outbox(event_type, recipient_email, payload)
  values ('seller_application_status', v_email, jsonb_build_object(
    'firstName', coalesce(nullif(split_part(v_full_name, ' ', 1), ''), 'there'),
    'applicationNumber', v_app.application_number,
    'storeName', v_app.store_details ->> 'store_name',
    'status', v_next_status,
    'reason', nullif(trim(coalesce(p_reason, '')), '')
  ));
end;
$$;
revoke all on function public.review_seller_application(uuid, text, text) from public;
grant execute on function public.review_seller_application(uuid, text, text) to authenticated;

create or replace function public.add_seller_application_note(p_application_id uuid, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_note_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
  insert into public.seller_application_internal_notes(application_id, author_id, note)
  values (p_application_id, auth.uid(), trim(p_note)) returning id into v_note_id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, new_data)
  values (auth.uid(), 'ADMIN_NOTE_ADDED', 'seller_application', p_application_id, '{}'::jsonb);
  return v_note_id;
end;
$$;
revoke all on function public.add_seller_application_note(uuid, text) from public;
grant execute on function public.add_seller_application_note(uuid, text) to authenticated;

create or replace function public.review_seller_application_document(
  p_document_id uuid,
  p_status text,
  p_reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_document public.seller_application_documents;
  v_app public.seller_applications;
  v_email text;
  v_full_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('under_review', 'verified', 'rejected', 'expired', 'replacement_required') then
    raise exception 'Invalid document status';
  end if;
  if p_status in ('rejected', 'replacement_required') and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required for this document decision';
  end if;
  select * into v_document from public.seller_application_documents
    where id = p_document_id for update;
  if v_document.id is null then raise exception 'Document unavailable'; end if;
  update public.seller_application_documents set status = p_status, reviewed_by = auth.uid(),
    rejection_reason = case when p_status in ('rejected', 'replacement_required') then trim(p_reason) else null end,
    reviewed_at = now()
  where id = p_document_id;
  insert into public.seller_application_events(application_id, actor_id, actor_type, action, metadata)
  values (v_document.application_id, auth.uid(), 'admin', 'DOCUMENT_' || upper(p_status),
    jsonb_build_object('document_type', v_document.document_type, 'reason', nullif(trim(coalesce(p_reason, '')), '')));
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, new_data)
  values (auth.uid(), 'DOCUMENT_' || upper(p_status), 'seller_application_document', p_document_id,
    jsonb_build_object('application_id', v_document.application_id, 'document_type', v_document.document_type));
  if p_status in ('rejected', 'replacement_required') then
    update public.seller_applications set status = 'action_required',
      action_required_reason = trim(p_reason), reviewed_at = now(), reviewed_by = auth.uid(), updated_at = now()
    where id = v_document.application_id returning * into v_app;
    select email, full_name into v_email, v_full_name from public.profiles where id = v_app.profile_id;
    insert into public.seller_application_events(application_id, actor_id, actor_type, action, metadata)
    values (v_app.id, auth.uid(), 'admin', 'ADMIN_REQUESTED_CHANGES',
      jsonb_build_object('document_type', v_document.document_type, 'reason', trim(p_reason)));
    insert into public.account_email_outbox(event_type, recipient_email, payload)
    values ('seller_application_status', v_email, jsonb_build_object(
      'firstName', coalesce(nullif(split_part(v_full_name, ' ', 1), ''), 'there'),
      'applicationNumber', v_app.application_number,
      'storeName', v_app.store_details ->> 'store_name',
      'status', 'action_required',
      'reason', trim(p_reason)
    ));
  end if;
end;
$$;
revoke all on function public.review_seller_application_document(uuid, text, text) from public;
grant execute on function public.review_seller_application_document(uuid, text, text) to authenticated;

revoke insert, update, delete on public.seller_application_events from anon, authenticated;
revoke insert, update, delete on public.seller_application_internal_notes from anon, authenticated;
revoke insert, update, delete on public.seller_agreement_acceptances from anon, authenticated;
revoke insert, update, delete on public.seller_application_payout_details from anon, authenticated;

insert into public.seller_agreement_versions (
  agreement_type, version, title, content_url, is_required, is_active
) values
  ('marketplace_terms', '1.0', 'Marketplace Terms of Service', '/terms', true, true),
  ('privacy_policy', '1.0', 'Privacy Policy', '/privacy', true, true)
on conflict (agreement_type, version) do nothing;

insert into public.seller_onboarding_field_requirements(section, field_key, is_required, help_text)
values
  ('personal', 'full_legal_name', true, 'Used to verify the account holder.'),
  ('store', 'store_name', true, 'This is the name customers will see.'),
  ('payout', 'account_holder_name', true, 'Must match the payout account.'),
  ('payout', 'bank_name', true, 'Used to route seller payouts.'),
  ('payout', 'account_number', true, 'Used only for seller payouts.'),
  ('payout', 'country', true, 'Determines supported payout routing.'),
  ('payout', 'currency', true, 'Currency used for seller payouts.')
on conflict do nothing;
insert into public.seller_onboarding_field_requirements(section, field_key, seller_type, is_required, help_text)
values
  ('business', 'legal_business_name', 'company', true, 'Enter the registered legal business name.')
on conflict do nothing;

-- Preserve existing approved sellers as applications before restricting the
-- legacy seller_profiles row. Only approved, existing stores are snapshotted.
insert into public.seller_applications (
  profile_id, status, seller_type, country, personal_details, business_details,
  store_details, submitted_at, reviewed_at, reviewed_by, approved_at, created_at, updated_at
)
select
  sp.profile_id, 'approved', 'other', coalesce(b.country_of_origin, 'South Africa'),
  jsonb_build_object('full_legal_name', coalesce(p.full_name, '')),
  jsonb_strip_nulls(jsonb_build_object(
    'business_registration_number', sp.business_registration_number,
    'vat_number', sp.vat_number,
    'business_email', sp.business_email,
    'business_phone', sp.business_phone
  )),
  jsonb_strip_nulls(jsonb_build_object(
    'store_name', sp.store_name,
    'store_description', sp.store_description,
    'store_logo_url', sp.store_logo_url,
    'store_banner_url', sp.store_banner_url,
    'store_slug', sp.store_slug
  )),
  coalesce(sp.approved_at, sp.created_at), coalesce(sp.approved_at, sp.created_at),
  sp.approved_by, sp.approved_at, sp.created_at, sp.updated_at
from public.seller_profiles sp
join public.profiles p on p.id = sp.profile_id
left join public.brands b on b.seller_id = sp.id
where sp.status = 'approved' and sp.deleted_at is null
  and not exists (
    select 1 from public.seller_applications a
    where a.profile_id = sp.profile_id and a.status = 'approved'
  );

do $$
declare
  v_has_key boolean;
begin
  if to_regclass('vault.decrypted_secrets') is null then
    raise exception 'Enable Supabase Vault before applying seller payout migration';
  end if;
  execute 'select exists (select 1 from vault.decrypted_secrets where name = ''seller_payout_encryption_key'' and length(decrypted_secret) >= 32)'
    into v_has_key;
  if not v_has_key then
    raise exception 'Create the seller_payout_encryption_key secret in Supabase Vault before applying this migration';
  end if;
end;
$$;

insert into public.seller_application_payout_details (
  application_id, payout_details_ciphertext, created_at, updated_at
)
select
  a.id,
  public.pgp_sym_encrypt(jsonb_strip_nulls(jsonb_build_object(
    'account_holder_name', sp.bank_account_holder,
    'bank_name', sp.bank_name,
    'account_number', sp.bank_account_number,
    'branch_code', sp.bank_branch_code,
    'country', a.country,
    'currency', 'ZAR'
  ))::text,
  (select decrypted_secret from vault.decrypted_secrets where name = 'seller_payout_encryption_key' limit 1),
  'cipher-algo=aes256'),
  sp.updated_at, sp.updated_at
from public.seller_profiles sp
join public.seller_applications a on a.profile_id = sp.profile_id and a.status = 'approved'
where sp.deleted_at is null and (
  sp.bank_account_holder is not null or sp.bank_name is not null
  or sp.bank_account_number is not null or sp.bank_branch_code is not null
)
on conflict (application_id) do nothing;

-- The legacy seller profile is visible for approved storefronts. Restrict
-- browser SELECT to storefront-safe columns; payout details live separately.
revoke select on table public.seller_profiles from public, anon, authenticated;
grant select (
  id, profile_id, brand_public_id, store_name, store_slug, store_description,
  store_logo_url, store_banner_url, status, is_verified, average_rating,
  total_reviews, created_at, updated_at, deleted_at
) on table public.seller_profiles to anon, authenticated;

alter table public.account_email_outbox
  drop constraint if exists account_email_outbox_event_type_check;
alter table public.account_email_outbox
  add constraint account_email_outbox_event_type_check
  check (event_type in ('customer_welcome', 'brand_welcome', 'seller_application_received', 'seller_application_status'));

grant execute on function public.review_seller_application_document(uuid, text, text) to authenticated;

grant select on public.seller_onboarding_field_requirements, public.seller_document_requirements,
  public.seller_agreement_versions to authenticated;
grant select on public.seller_applications,
  public.seller_application_documents, public.seller_agreement_acceptances,
  public.seller_application_events, public.seller_application_internal_notes to authenticated;