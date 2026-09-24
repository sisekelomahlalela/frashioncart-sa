-- =====================================================================
-- 006_customer_notifications.sql
-- Notifications, plus wishlist scaffolding for future wishlist feature.
-- =====================================================================

create table if not exists public.customer_notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,

  type text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_customer_notifications_customer_id on public.customer_notifications (customer_id);
create index if not exists idx_customer_notifications_unread on public.customer_notifications (customer_id, is_read);

-- Wishlist scaffolding (product linkage to be added once the product
-- schema migration lands; product_id kept generic/uuid for now).
create table if not exists public.customer_wishlists (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,
  product_id uuid not null,

  created_at timestamptz not null default now(),

  unique (customer_id, product_id)
);

create index if not exists idx_customer_wishlists_customer_id on public.customer_wishlists (customer_id);

comment on table public.customer_notifications is 'In-app notifications for a customer.';
comment on table public.customer_wishlists is 'Customer wishlist entries. product_id references the products table once wired up.';
