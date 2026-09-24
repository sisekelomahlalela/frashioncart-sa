-- =====================================================================
-- 001_customer_profiles.sql
-- Core customer identity table.
-- customer_id (FC-CUS-000001 style) is populated by a trigger created
-- in 008_customer_id_generator.sql, which runs AFTER this migration.
-- =====================================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  customer_id text unique,

  first_name text,
  last_name text,
  full_name text,
  email text not null,
  phone text,

  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),

  avatar_url text,

  country text default 'South Africa',
  province text,
  city text,
  address text,
  postal_code text,

  preferred_language text not null default 'en',
  currency text not null default 'ZAR',

  auth_provider text not null default 'email' check (auth_provider in ('email', 'google')),

  role text not null default 'customer' check (role in ('customer', 'brand', 'admin', 'super_admin')),

  email_verified boolean not null default false,
  phone_verified boolean not null default false,

  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'deactivated', 'deleted')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz
);

create index if not exists idx_customer_profiles_user_id on public.customer_profiles (user_id);
create index if not exists idx_customer_profiles_customer_id on public.customer_profiles (customer_id);
create index if not exists idx_customer_profiles_email on public.customer_profiles (lower(email));
create index if not exists idx_customer_profiles_account_status on public.customer_profiles (account_status);

-- Keep updated_at fresh on every write.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_customer_profiles_updated_at on public.customer_profiles;
create trigger trg_customer_profiles_updated_at
  before update on public.customer_profiles
  for each row
  execute function public.set_updated_at();

comment on table public.customer_profiles is 'Primary customer identity record, one row per auth.users row with role = customer.';
comment on column public.customer_profiles.customer_id is 'Permanent public customer identifier, format FC-CUS-000001. Populated by trigger in 008_customer_id_generator.sql.';
