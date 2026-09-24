-- =====================================================================
-- 007_customer_activity_logs.sql
-- Append-only activity/audit log for meaningful customer actions.
-- =====================================================================

create table if not exists public.customer_activity_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,

  action text not null check (action in (
    'ACCOUNT_CREATED',
    'GOOGLE_LOGIN',
    'EMAIL_LOGIN',
    'FACEBOOK_LOGIN',
    'EMAIL_VERIFIED',
    'BIOMETRIC_LOGIN',
    'LOGOUT',
    'PASSWORD_CHANGED',
    'PASSWORD_RESET_REQUESTED',
    'PROFILE_UPDATED',
    'ADDRESS_ADDED',
    'ADDRESS_UPDATED',
    'ADDRESS_DELETED',
    'WISHLIST_UPDATED',
    'ORDER_CREATED',
    'ORDER_CANCELLED',
    'ACCOUNT_DELETED'
  )),

  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  user_agent text,

  created_at timestamptz not null default now()
);

create index if not exists idx_customer_activity_logs_customer_id on public.customer_activity_logs (customer_id);
create index if not exists idx_customer_activity_logs_action on public.customer_activity_logs (action);
create index if not exists idx_customer_activity_logs_created_at on public.customer_activity_logs (created_at desc);

comment on table public.customer_activity_logs is 'Append-only audit log of meaningful customer actions.';
