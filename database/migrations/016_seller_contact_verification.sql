-- Keep contact-verification facts with the private seller application rather
-- than in the public storefront/profile records. Email confirmation continues
-- to be owned by Supabase Auth; phone verification is intentionally marked as
-- unavailable until an SMS provider is introduced.

alter table public.seller_applications
  add column if not exists email_verified_at timestamptz,
  add column if not exists phone_verification_status text not null default 'not_configured'
    check (phone_verification_status in ('not_configured', 'pending', 'verified', 'failed')),
  add column if not exists phone_verified_at timestamptz;

update public.seller_applications application
set email_verified_at = auth_user.email_confirmed_at
from auth.users auth_user
where application.profile_id = auth_user.id
  and auth_user.email_confirmed_at is not null
  and application.email_verified_at is null;

create or replace function public.record_seller_application_contact_verification()
returns trigger language plpgsql security definer set search_path = public, auth as $$
declare
  v_email_verified_at timestamptz;
begin
  if new.status = 'submitted' and old.status is distinct from 'submitted' then
    select email_confirmed_at into v_email_verified_at
    from auth.users
    where id = new.profile_id;
    if v_email_verified_at is null then
      raise exception 'Confirm your email before submitting';
    end if;
    new.email_verified_at := v_email_verified_at;
  end if;
  return new;
end;
$$;

drop trigger if exists seller_applications_record_contact_verification on public.seller_applications;
create trigger seller_applications_record_contact_verification
  before update of status on public.seller_applications
  for each row execute function public.record_seller_application_contact_verification();
