-- =====================================================================
-- 002_customer_addresses.sql
-- Home / billing / shipping addresses, multiple per customer.
-- =====================================================================

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,

  address_type text not null default 'shipping' check (address_type in ('home', 'billing', 'shipping')),

  full_name text not null,
  phone text not null,

  address_line_1 text not null,
  address_line_2 text,
  city text not null,
  province text not null,
  postal_code text not null,
  country text not null default 'South Africa',

  is_default boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_addresses_customer_id on public.customer_addresses (customer_id);
create index if not exists idx_customer_addresses_type on public.customer_addresses (customer_id, address_type);

drop trigger if exists trg_customer_addresses_updated_at on public.customer_addresses;
create trigger trg_customer_addresses_updated_at
  before update on public.customer_addresses
  for each row
  execute function public.set_updated_at();

-- Ensure only one default address per (customer, address_type).
create or replace function public.enforce_single_default_address()
returns trigger
language plpgsql
as $$
begin
  if new.is_default then
    update public.customer_addresses
    set is_default = false
    where customer_id = new.customer_id
      and address_type = new.address_type
      and id <> new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_customer_addresses_single_default on public.customer_addresses;
create trigger trg_customer_addresses_single_default
  before insert or update on public.customer_addresses
  for each row
  execute function public.enforce_single_default_address();

comment on table public.customer_addresses is 'Multiple home/billing/shipping addresses per customer.';
