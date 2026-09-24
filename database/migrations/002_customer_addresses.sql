-- =====================================================================
-- 005_customer_login_history.sql
-- Login audit trail, plus lightweight session metadata.
-- =====================================================================

create table if not exists public.customer_login_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,

  login_at timestamptz not null default now(),
  ip_address text,
  user_agent text,
  browser text,
  operating_system text,
  device text,

  auth_provider text not null default 'email' check (auth_provider in ('email', 'google')),
  success boolean not null default true,
  failure_reason text
);

create index if not exists idx_customer_login_history_customer_id on public.customer_login_history (customer_id);
create index if not exists idx_customer_login_history_login_at on public.customer_login_history (login_at desc);

-- Safe session metadata only. Supabase's own auth.sessions table
-- remains the source of truth for actual tokens; we never duplicate
-- refresh/access tokens here.
create table if not exists public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,

  session_id text not null,
  ip_address text,
  user_agent text,
  device text,

  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked boolean not null default false
);

create unique index if not exists idx_customer_sessions_session_id on public.customer_sessions (session_id);
create index if not exists idx_customer_sessions_customer_id on public.customer_sessions (customer_id);

comment on table public.customer_login_history is 'Append-only audit trail of login attempts.';
comment on table public.customer_sessions is 'Safe, non-sensitive session metadata for display purposes (e.g. "active devices").';
