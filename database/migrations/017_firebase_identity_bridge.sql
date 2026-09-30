-- FrashionCart S.A. Migration 017: Firebase Identity Bridge
-- Maps Firebase UIDs to application profile UUIDs.
-- Required because authentication moved from Supabase Auth to Firebase Auth,
-- but the application database remains in Supabase/PostgreSQL.

-- Identity mapping table
create table if not exists public.user_identities (
  id uuid primary key default gen_random_uuid(),
  firebase_uid text not null unique,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'firebase',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_identities_firebase_uid on public.user_identities(firebase_uid);
create index if not exists idx_user_identities_profile_id on public.user_identities(profile_id);

-- Enable RLS
alter table public.user_identities enable row level security;

-- Only service_role can access this table (server-side only)
grant select, insert, update, delete on public.user_identities to service_role;

-- Drop the FK constraint from profiles to auth.users since we now use Firebase Auth.
-- The profiles table keeps its UUID primary key but no longer requires a matching auth.users row.
do $$
begin
  begin
    alter table public.profiles drop constraint if exists profiles_id_fkey;
  exception when others then
    null;
  end;
end $$;

-- Also drop FK from customer_profiles to auth.users if it exists
do $$
begin
  begin
    alter table public.customer_profiles drop constraint if exists customer_profiles_user_id_fkey;
  exception when others then
    null;
  end;
end $$;
