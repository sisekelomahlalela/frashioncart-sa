create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.generate_brand_id()
returns text
language sql
stable
as $$
  select 'FC-BR-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
$$;

create type public.user_role as enum ('customer', 'brand', 'admin');
create type public.brand_status as enum ('pending', 'under_review', 'approved', 'rejected', 'suspended');
create type public.product_status as enum ('draft', 'published', 'archived');
create type public.order_status as enum (
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
  'failed'
);
create type public.payment_status as enum ('pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  phone text,
  avatar_url text,
  role public.user_role not null default 'customer',
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  brand_id text not null unique default public.generate_brand_id(),
  name text not null,
  slug text not null unique,
  description text,
  logo_url text,
  contact_name text,
  contact_email text not null,
  contact_phone text,
  business_name text,
  registration_number text,
  country text not null default 'South Africa',
  status public.brand_status not null default 'pending',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index idx_brands_owner_id on public.brands(owner_id);
create index idx_brands_status on public.brands(status);

create trigger brands_set_updated_at
before update on public.brands
for each row
execute function public.set_updated_at();

create table public.brand_users (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'manager', 'editor')),
  created_at timestamptz not null default now(),
  unique (brand_id, user_id)
);

create index idx_brand_users_user_id on public.brand_users(user_id);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home',
  full_name text not null,
  phone text not null,
  street text not null,
  suburb text,
  city text not null,
  province text not null,
  postal_code text not null,
  country text not null default 'South Africa',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_addresses_profile_id on public.addresses(profile_id);

create trigger addresses_set_updated_at
before update on public.addresses
for each row
execute function public.set_updated_at();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  image_url text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger categories_set_updated_at
before update on public.categories
for each row
execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  short_description text,
  price numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2),
  currency text not null default 'ZAR',
  status public.product_status not null default 'draft',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint products_compare_at_price_check check (compare_at_price is null or compare_at_price >= price)
);

create index idx_products_brand_id on public.products(brand_id);
create index idx_products_category_id on public.products(category_id);
create index idx_products_status on public.products(status);

create trigger products_set_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text text,
  display_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_product_images_product_id on public.product_images(product_id);

create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, product_id)
);

create index idx_wishlists_profile_id on public.wishlists(profile_id);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0),
  size text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, product_id, size, color)
);

create trigger cart_items_set_updated_at
before update on public.cart_items
for each row
execute function public.set_updated_at();

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  order_number text not null unique,
  status public.order_status not null default 'pending',
  subtotal numeric(10,2) not null default 0 check (subtotal >= 0),
  shipping_fee numeric(10,2) not null default 0 check (shipping_fee >= 0),
  discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(10,2) not null default 0 check (total_amount >= 0),
  currency text not null default 'ZAR',
  shipping_address_id uuid references public.addresses(id) on delete set null,
  billing_address_id uuid references public.addresses(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_orders_customer_id on public.orders(customer_id);
create index idx_orders_status on public.orders(status);

create trigger orders_set_updated_at
before update on public.orders
for each row
execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  line_total numeric(10,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index idx_order_items_order_id on public.order_items(order_id);
create index idx_order_items_product_id on public.order_items(product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'manual' check (provider in ('payfast', 'yoco', 'stripe', 'paypal', 'manual')),
  provider_reference text,
  status public.payment_status not null default 'pending',
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'ZAR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_payments_order_id on public.payments(order_id);

create trigger payments_set_updated_at
before update on public.payments
for each row
execute function public.set_updated_at();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index idx_reviews_product_id on public.reviews(product_id);
create index idx_reviews_user_id on public.reviews(user_id);

create trigger reviews_set_updated_at
before update on public.reviews
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.brand_users enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.wishlists enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;

create policy "profiles_select_own"
on public.profiles
for select
using (auth.uid() = id);

create policy "profiles_update_own"
on public.profiles
for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "profiles_insert_own"
on public.profiles
for insert
with check (auth.uid() = id);

create policy "brands_select_public_or_owned"
on public.brands
for select
using (
  status = 'approved'
  or owner_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brands.id
      and bu.user_id = auth.uid()
  )
);

create policy "brands_manage_owned"
on public.brands
for insert
with check (owner_id = auth.uid());

create policy "brands_update_owned"
on public.brands
for update
using (
  owner_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brands.id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
)
with check (
  owner_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brands.id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
);

create policy "brand_users_select_own_brand"
on public.brand_users
for select
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brand_users.brand_id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
);

create policy "brand_users_manage_own_brand"
on public.brand_users
for insert
with check (
  exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brand_users.brand_id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
);

create policy "brand_users_update_own_brand"
on public.brand_users
for update
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brand_users.brand_id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.brand_users bu
    where bu.brand_id = public.brand_users.brand_id
      and bu.user_id = auth.uid()
      and bu.role in ('owner', 'manager')
  )
);

create policy "addresses_select_own"
on public.addresses
for select
using (profile_id = auth.uid());

create policy "addresses_manage_own"
on public.addresses
for all
using (profile_id = auth.uid())
with check (profile_id = auth.uid());

create policy "categories_read_public"
on public.categories
for select
using (is_active = true);

create policy "categories_manage_admin"
on public.categories
for all
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

create policy "products_read_public"
on public.products
for select
using (status = 'published' or exists (
  select 1 from public.brands b
  where b.id = public.products.brand_id
    and (
      b.owner_id = auth.uid()
      or exists (
        select 1 from public.brand_users bu
        where bu.brand_id = b.id and bu.user_id = auth.uid()
      )
    )
));

create policy "products_manage_brand"
on public.products
for all
using (
  exists (
    select 1 from public.brands b
    where b.id = public.products.brand_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
)
with check (
  exists (
    select 1 from public.brands b
    where b.id = public.products.brand_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
);

create policy "product_images_manage_brand"
on public.product_images
for all
using (
  exists (
    select 1 from public.products p
    join public.brands b on b.id = p.brand_id
    where p.id = public.product_images.product_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
)
with check (
  exists (
    select 1 from public.products p
    join public.brands b on b.id = p.brand_id
    where p.id = public.product_images.product_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
);

create policy "wishlists_manage_own"
on public.wishlists
for all
using (profile_id = auth.uid())
with check (profile_id = auth.uid());

create policy "cart_items_manage_own"
on public.cart_items
for all
using (profile_id = auth.uid())
with check (profile_id = auth.uid());

create policy "orders_select_own_or_brand"
on public.orders
for select
using (
  customer_id = auth.uid()
  or exists (
    select 1 from public.order_items oi
    join public.products p on p.id = oi.product_id
    join public.brands b on b.id = p.brand_id
    where oi.order_id = public.orders.id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
);

create policy "orders_manage_own"
on public.orders
for insert
with check (customer_id = auth.uid());

create policy "orders_update_own"
on public.orders
for update
using (customer_id = auth.uid())
with check (customer_id = auth.uid());

create policy "order_items_select_own_or_brand"
on public.order_items
for select
using (
  exists (
    select 1 from public.orders o
    where o.id = public.order_items.order_id
      and o.customer_id = auth.uid()
  )
  or exists (
    select 1 from public.products p
    join public.brands b on b.id = p.brand_id
    where p.id = public.order_items.product_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
);

create policy "order_items_insert_own"
on public.order_items
for insert
with check (
  exists (
    select 1 from public.orders o
    where o.id = public.order_items.order_id
      and o.customer_id = auth.uid()
  )
);

create policy "payments_select_own_or_brand"
on public.payments
for select
using (
  exists (
    select 1 from public.orders o
    where o.id = public.payments.order_id
      and o.customer_id = auth.uid()
  )
  or exists (
    select 1 from public.order_items oi
    join public.products p on p.id = oi.product_id
    join public.brands b on b.id = p.brand_id
    where oi.order_id = public.payments.order_id
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.brand_users bu
          where bu.brand_id = b.id and bu.user_id = auth.uid()
        )
      )
  )
);

create policy "reviews_read_public"
on public.reviews
for select
using (true);

create policy "reviews_manage_own"
on public.reviews
for all
using (user_id = auth.uid())
with check (user_id = auth.uid());
