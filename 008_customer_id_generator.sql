-- =====================================================================
-- 003_customer_preferences.sql
-- Language / currency / notification & marketing preferences.
-- =====================================================================

create table if not exists public.customer_preferences (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customer_profiles (id) on delete cascade,

  preferred_language text not null default 'en',
  currency text not null default 'ZAR',

  marketing_emails boolean not null default true,
  order_notifications boolean not null default true,
  promotional_notifications boolean not null default true,
  email_notifications boolean not null default true,
  sms_notifications boolean not null default false,
  push_notifications boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_preferences_customer_id on public.customer_preferences (customer_id);

drop trigger if exists trg_customer_preferences_updated_at on public.customer_preferences;
create trigger trg_customer_preferences_updated_at
  before update on public.customer_preferences
  for each row
  execute function public.set_updated_at();

comment on table public.customer_preferences is 'Per-customer notification, language and currency preferences.';
