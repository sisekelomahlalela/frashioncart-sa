-- ==============================================================================
-- FRASHIONCART S.A. — OFFICIAL SUPABASE POSTGRESQL SCHEMA & SECURITY MIGRATION
-- Multi-Vendor South African Fashion Marketplace Database Schema
-- Execute in Supabase SQL Editor or controlled psql migration runner
-- ==============================================================================

-- 1. Enable required extensions (wrapped cleanly for atomic DDL rollout)
BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Create / Upgrade PROFILES table (Customers, Sellers, Administrators)
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'seller', 'brand', 'admin', 'super_admin')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  password_hash TEXT,
  brand_name TEXT,
  brand_slug TEXT,
  brand_public_id TEXT,
  store_name TEXT,
  brand_location TEXT,
  brand_tagline TEXT,
  brand_status TEXT CHECK (brand_status IN ('pending', 'under_review', 'approved', 'rejected', 'suspended') OR brand_status IS NULL),
  seller_status TEXT CHECK (seller_status IN ('pending', 'under_review', 'action_required', 'approved', 'rejected', 'suspended') OR seller_status IS NULL),
  seller_profile_id TEXT,
  seller_application_id TEXT,
  seller_application_status TEXT,
  pending_seller_onboarding BOOLEAN NOT NULL DEFAULT FALSE,
  addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  bank_details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotent column upgrades for pre-existing tables
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS brand_slug TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS brand_public_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS store_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pending_seller_onboarding BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS addresses JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bank_details JSONB;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_brand_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_brand_status_check
  CHECK (brand_status IN ('pending', 'under_review', 'approved', 'rejected', 'suspended') OR brand_status IS NULL);
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_seller_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_seller_status_check
  CHECK (seller_status IN ('pending', 'under_review', 'action_required', 'approved', 'rejected', 'suspended') OR seller_status IS NULL);
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('customer', 'seller', 'brand', 'admin', 'super_admin'));

-- 3. Create SELLER_APPLICATIONS table
CREATE TABLE IF NOT EXISTS public.seller_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'action_required', 'approved', 'rejected')),
  seller_type TEXT NOT NULL DEFAULT 'individual',
  country TEXT NOT NULL DEFAULT 'South Africa',
  personal_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  business_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  store_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_required_reason TEXT,
  rejection_reason TEXT,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Create PRODUCTS table (Multi-Vendor Marketplace Pieces)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  brand_slug TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  sale_price_override NUMERIC(10, 2) CHECK (sale_price_override >= 0),
  category TEXT NOT NULL,
  categories TEXT[],
  gender TEXT NOT NULL,
  sizes TEXT[] NOT NULL,
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags TEXT[],
  image TEXT NOT NULL,
  images TEXT[],
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  description TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'archived', 'out_of_stock')),
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published', 'pending_review', 'rejected', 'suspended')),
  moderation_reason TEXT,
  is_new BOOLEAN NOT NULL DEFAULT FALSE,
  trending BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3, 2) DEFAULT 5.00,
  discount_pct NUMERIC(5, 2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'published';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS moderation_reason TEXT;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_moderation_status_check;
ALTER TABLE public.products ADD CONSTRAINT products_moderation_status_check
  CHECK (moderation_status IN ('published', 'pending_review', 'rejected', 'suspended'));

-- 5. Create ORDERS table
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('payfast', 'yoco', 'card', 'eft', 'cod')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  coupon_code TEXT,
  notes TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded'));

-- 6. Create ORDER_ITEMS table (Multi-Vendor line items)
CREATE TABLE IF NOT EXISTS public.order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  brand_slug TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL,
  size TEXT,
  color TEXT,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  commission_amount NUMERIC(10, 2) NOT NULL CHECK (commission_amount >= 0),
  seller_earning NUMERIC(10, 2) NOT NULL CHECK (seller_earning >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  carrier TEXT,
  tracking_number TEXT,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- 7. Create RETURN_REQUESTS table
CREATE TABLE IF NOT EXISTS public.return_requests (
  id TEXT PRIMARY KEY,
  return_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  order_number TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT,
  customer_email TEXT,
  item_id TEXT,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL DEFAULT '',
  brand_name TEXT NOT NULL,
  size TEXT,
  color TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  reason TEXT NOT NULL,
  notes TEXT,
  admin_notes TEXT,
  rejection_reason TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'collection_scheduled', 'in_transit', 'received', 'refunded', 'rejected', 'declined')),
  refund_amount NUMERIC(10, 2) NOT NULL CHECK (refund_amount >= 0),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT,
  courier TEXT,
  waybill_number TEXT
);

ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS customer_email TEXT;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS item_id TEXT;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE public.return_requests ADD COLUMN IF NOT EXISTS resolved_by TEXT;
ALTER TABLE public.return_requests DROP CONSTRAINT IF EXISTS return_requests_status_check;
ALTER TABLE public.return_requests ADD CONSTRAINT return_requests_status_check
  CHECK (status IN ('requested', 'approved', 'collection_scheduled', 'in_transit', 'received', 'refunded', 'rejected', 'declined'));

-- 8. Create PRODUCT_REVIEWS table
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  body TEXT,
  verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending_review', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Create ADMIN_AUDIT_LOGS table (Immutable governance audit log)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  category TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  target_name TEXT,
  details TEXT NOT NULL,
  reason TEXT,
  ip_address TEXT
);

ALTER TABLE public.admin_audit_logs ADD COLUMN IF NOT EXISTS reason TEXT;

-- 10. Payment Idempotency & Webhook Ledger Table
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('payfast', 'yoco', 'cod', 'eft', 'card')),
  provider_payment_id TEXT NOT NULL UNIQUE,
  event_type TEXT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL,
  raw_payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Seller Payouts & Settlements Table
CREATE TABLE IF NOT EXISTS public.seller_payouts (
  id TEXT PRIMARY KEY,
  payout_number TEXT NOT NULL UNIQUE,
  seller_id TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  orders_count INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('eft', 'bank_transfer', 'payfast_payout')),
  reference_number TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number_masked TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'processing', 'on_hold')),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_by TEXT NOT NULL,
  notes TEXT
);

-- 12. Support Tickets Table
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('order', 'delivery', 'return', 'payment', 'seller_inquiry', 'general')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  assigned_to TEXT,
  order_number TEXT,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Direct Buyer <-> Seller Messaging Tables
CREATE TABLE IF NOT EXISTS public.direct_threads (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  seller_brand_name TEXT NOT NULL,
  product_id TEXT,
  product_name TEXT,
  order_number TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES public.direct_threads(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('customer', 'seller', 'admin')),
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL,
  read_by_customer BOOLEAN NOT NULL DEFAULT FALSE,
  read_by_seller BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Marketplace Settings & Categories Tables
CREATE TABLE IF NOT EXISTS public.marketplace_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  gender TEXT NOT NULL CHECK (gender IN ('Women', 'Men', 'Unisex', 'Accessories', 'Kids')),
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Server Auth Token Revocation & Password Reset Persistence Tables
CREATE TABLE IF NOT EXISTS public.revoked_sessions (
  token_jti TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15b. Persistent Email Delivery Ledger & Deduplication
CREATE TABLE IF NOT EXISTS public.email_logs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_message_id TEXT,
  to_email TEXT NOT NULL,
  to_name TEXT,
  from_email TEXT NOT NULL,
  reply_to TEXT NOT NULL,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  template_id TEXT,
  template_name TEXT,
  category TEXT NOT NULL DEFAULT 'custom',
  status TEXT NOT NULL DEFAULT 'requested',
  failure_reason TEXT,
  idempotency_key TEXT UNIQUE,
  is_test BOOLEAN NOT NULL DEFAULT FALSE,
  events JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ
);

-- 15c. Admin Staff RBAC Roster Table
CREATE TABLE IF NOT EXISTS public.staff_members (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'moderator',
  department TEXT NOT NULL DEFAULT 'Operations',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  permissions TEXT[] NOT NULL DEFAULT ARRAY['overview'],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Create Indexes for High Performance Queries
CREATE INDEX IF NOT EXISTS idx_email_logs_created_at ON public.email_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON public.email_logs(status);
CREATE INDEX IF NOT EXISTS idx_products_brand_slug ON public.products(brand_slug);
CREATE INDEX IF NOT EXISTS idx_products_owner_id ON public.products(owner_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_mod_status ON public.products(moderation_status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON public.orders(placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_seller_id ON public.order_items(seller_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_return_requests_customer_id ON public.return_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON public.product_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_customer_id ON public.support_tickets(customer_id);
CREATE INDEX IF NOT EXISTS idx_direct_threads_participants ON public.direct_threads(customer_id, seller_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_thread_id ON public.direct_messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_seller_payouts_seller_id ON public.seller_payouts(seller_id);

-- 17. Enable Row Level Security (RLS) on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revoked_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;

-- 18. Security Helper & Hardened Row Level Security Policies (Production Recommended)
-- Note: Server API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS ONLY after
-- server RBAC verification. Direct anon/authenticated clients are strictly constrained.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()::text
      AND role IN ('admin', 'super_admin')
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_order_owner(p_order_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders
    WHERE id = p_order_id
      AND customer_id = auth.uid()::text
  );
$$;

CREATE OR REPLACE FUNCTION public.is_order_seller(p_order_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.order_items
    WHERE order_id = p_order_id
      AND seller_id = auth.uid()::text
  );
$$;

-- Protect sensitive columns (password_hash / bank_details) from direct table-level SELECT
REVOKE SELECT ON public.profiles FROM anon, authenticated, PUBLIC;
GRANT SELECT (
  id, email, email_verified, role, first_name, last_name, full_name, phone, avatar_url, is_active,
  brand_name, brand_slug, brand_public_id, store_name, brand_location, brand_tagline,
  brand_status, seller_status, seller_profile_id, seller_application_id,
  seller_application_status, pending_seller_onboarding, addresses, created_at, updated_at
) ON public.profiles TO authenticated;

-- Drop legacy policies safely before recreating
DROP POLICY IF EXISTS "Public can view active products" ON public.products;
DROP POLICY IF EXISTS "Sellers can manage products" ON public.products;
DROP POLICY IF EXISTS "Sellers insert own products" ON public.products;
DROP POLICY IF EXISTS "Sellers update own products" ON public.products;
DROP POLICY IF EXISTS "Sellers delete own products" ON public.products;
DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
DROP POLICY IF EXISTS "Users can view relevant orders" ON public.orders;
DROP POLICY IF EXISTS "Users can manage orders" ON public.orders;
DROP POLICY IF EXISTS "Order visibility scoped by ownership" ON public.orders;
DROP POLICY IF EXISTS "Orders insert restricted to owner" ON public.orders;
DROP POLICY IF EXISTS "Orders update restricted to admin" ON public.orders;
DROP POLICY IF EXISTS "Order items access" ON public.order_items;
DROP POLICY IF EXISTS "Order items visibility" ON public.order_items;
DROP POLICY IF EXISTS "Order items seller fulfillment or admin" ON public.order_items;
DROP POLICY IF EXISTS "Public read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Profiles update" ON public.profiles;
DROP POLICY IF EXISTS "Users read own or admin profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile or admin" ON public.profiles;
DROP POLICY IF EXISTS "Applications access" ON public.seller_applications;
DROP POLICY IF EXISTS "Seller application ownership" ON public.seller_applications;
DROP POLICY IF EXISTS "Seller application insert/update owner" ON public.seller_applications;
DROP POLICY IF EXISTS "Seller application update" ON public.seller_applications;
DROP POLICY IF EXISTS "Public read reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Insert reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Authenticated insert own reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Admin review moderation" ON public.product_reviews;
DROP POLICY IF EXISTS "Return requests access" ON public.return_requests;
DROP POLICY IF EXISTS "Return requests owner or admin" ON public.return_requests;
DROP POLICY IF EXISTS "Return requests insert owner" ON public.return_requests;
DROP POLICY IF EXISTS "Return requests admin update" ON public.return_requests;
DROP POLICY IF EXISTS "Audit logs access" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Audit logs admin read/insert only" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Audit logs admin insert" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Admin view payment transactions" ON public.payment_transactions;
DROP POLICY IF EXISTS "Seller payouts visibility" ON public.seller_payouts;
DROP POLICY IF EXISTS "Support tickets visibility" ON public.support_tickets;
DROP POLICY IF EXISTS "Support tickets insert" ON public.support_tickets;
DROP POLICY IF EXISTS "Support tickets update" ON public.support_tickets;
DROP POLICY IF EXISTS "Direct threads ownership" ON public.direct_threads;
DROP POLICY IF EXISTS "Direct messages ownership" ON public.direct_messages;
DROP POLICY IF EXISTS "Public read active categories" ON public.categories;
DROP POLICY IF EXISTS "Admin manage categories" ON public.categories;
DROP POLICY IF EXISTS "Public read settings" ON public.marketplace_settings;
DROP POLICY IF EXISTS "Admin view email logs" ON public.email_logs;
DROP POLICY IF EXISTS "Admin manage staff members" ON public.staff_members;

-- Products
CREATE POLICY "Public can view active products" ON public.products
  FOR SELECT USING (
    (status = 'active' AND moderation_status = 'published')
    OR owner_id = auth.uid()::text
    OR public.is_admin()
  );
CREATE POLICY "Sellers insert own products" ON public.products
  FOR INSERT WITH CHECK (
    public.is_admin() OR (
      owner_id = auth.uid()::text AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()::text AND p.role = 'seller' AND p.seller_status = 'approved' AND p.is_active = TRUE
      )
    )
  );
CREATE POLICY "Sellers update own products" ON public.products
  FOR UPDATE USING (public.is_admin() OR owner_id = auth.uid()::text)
  WITH CHECK (public.is_admin() OR owner_id = auth.uid()::text);
CREATE POLICY "Sellers delete own products" ON public.products
  FOR DELETE USING (public.is_admin() OR owner_id = auth.uid()::text);

-- Profiles
CREATE POLICY "Users read own or admin profiles" ON public.profiles
  FOR SELECT USING (public.is_admin() OR id = auth.uid()::text);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid()::text AND role = 'customer');
CREATE POLICY "Users update own profile or admin" ON public.profiles
  FOR UPDATE USING (public.is_admin() OR id = auth.uid()::text)
  WITH CHECK (public.is_admin() OR (id = auth.uid()::text AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()::text)));

-- Orders
CREATE POLICY "Order visibility scoped by ownership" ON public.orders
  FOR SELECT USING (
    public.is_admin()
    OR customer_id = auth.uid()::text
    OR public.is_order_seller(orders.id)
  );
CREATE POLICY "Orders insert restricted to owner" ON public.orders
  FOR INSERT WITH CHECK (public.is_admin() OR customer_id = auth.uid()::text);
CREATE POLICY "Orders update restricted to admin" ON public.orders
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Order Items
CREATE POLICY "Order items visibility" ON public.order_items
  FOR SELECT USING (
    public.is_admin()
    OR seller_id = auth.uid()::text
    OR public.is_order_owner(order_items.order_id)
  );
CREATE POLICY "Order items seller fulfillment or admin" ON public.order_items
  FOR UPDATE USING (public.is_admin() OR seller_id = auth.uid()::text)
  WITH CHECK (public.is_admin() OR seller_id = auth.uid()::text);

-- Seller Applications
CREATE POLICY "Seller application ownership" ON public.seller_applications
  FOR SELECT USING (public.is_admin() OR user_id = auth.uid()::text);
CREATE POLICY "Seller application insert/update owner" ON public.seller_applications
  FOR INSERT WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY "Seller application update" ON public.seller_applications
  FOR UPDATE USING (public.is_admin() OR user_id = auth.uid()::text)
  WITH CHECK (public.is_admin() OR user_id = auth.uid()::text);

-- Reviews
CREATE POLICY "Public read reviews" ON public.product_reviews
  FOR SELECT USING (status = 'published' OR public.is_admin() OR customer_id = auth.uid()::text);
CREATE POLICY "Authenticated insert own reviews" ON public.product_reviews
  FOR INSERT WITH CHECK (customer_id = auth.uid()::text);
CREATE POLICY "Admin review moderation" ON public.product_reviews
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Return Requests
CREATE POLICY "Return requests owner or admin" ON public.return_requests
  FOR SELECT USING (public.is_admin() OR customer_id = auth.uid()::text);
CREATE POLICY "Return requests insert owner" ON public.return_requests
  FOR INSERT WITH CHECK (customer_id = auth.uid()::text);
CREATE POLICY "Return requests admin update" ON public.return_requests
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Audit logs (immutable append-only for admins)
CREATE POLICY "Audit logs admin read/insert only" ON public.admin_audit_logs
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Audit logs admin insert" ON public.admin_audit_logs
  FOR INSERT WITH CHECK (public.is_admin());

-- Payment Transactions (Admin-only read, server service_role writes)
CREATE POLICY "Admin view payment transactions" ON public.payment_transactions
  FOR SELECT USING (public.is_admin());

-- Seller Payouts (Admin or owning seller)
CREATE POLICY "Seller payouts visibility" ON public.seller_payouts
  FOR SELECT USING (public.is_admin() OR seller_id = auth.uid()::text);

-- Support Tickets
CREATE POLICY "Support tickets visibility" ON public.support_tickets
  FOR SELECT USING (public.is_admin() OR customer_id = auth.uid()::text);
CREATE POLICY "Support tickets insert" ON public.support_tickets
  FOR INSERT WITH CHECK (customer_id = auth.uid()::text);
CREATE POLICY "Support tickets update" ON public.support_tickets
  FOR UPDATE USING (public.is_admin() OR customer_id = auth.uid()::text);

-- Direct Threads & Messages (Strict participant or admin isolation)
CREATE POLICY "Direct threads ownership" ON public.direct_threads
  FOR ALL USING (public.is_admin() OR customer_id = auth.uid()::text OR seller_id = auth.uid()::text)
  WITH CHECK (public.is_admin() OR customer_id = auth.uid()::text OR seller_id = auth.uid()::text);
CREATE POLICY "Direct messages ownership" ON public.direct_messages
  FOR ALL USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.direct_threads t
      WHERE t.id = direct_messages.thread_id
        AND (t.customer_id = auth.uid()::text OR t.seller_id = auth.uid()::text)
    )
  );

-- Categories & Marketplace Settings & Admin Email/Staff
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admin manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Public read settings" ON public.marketplace_settings
  FOR SELECT USING (TRUE);
CREATE POLICY "Admin view email logs" ON public.email_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage staff members" ON public.staff_members
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 19. Atomic Inventory RPC Functions (Prevent concurrent last-unit overselling)
CREATE OR REPLACE FUNCTION public.decrement_product_stock_atomic(p_product_id TEXT, p_qty INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_rows INTEGER;
BEGIN
  IF p_qty <= 0 THEN
    RETURN FALSE;
  END IF;
  UPDATE public.products
  SET stock = stock - p_qty, updated_at = NOW()
  WHERE id = p_product_id
    AND status = 'active'
    AND moderation_status = 'published'
    AND stock >= p_qty;
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_product_stock_atomic(p_product_id TEXT, p_qty INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_qty > 0 THEN
    UPDATE public.products
    SET stock = stock + p_qty, updated_at = NOW()
    WHERE id = p_product_id;
  END IF;
END;
$$;

-- 20. Seed Root Administrators & Default Settings (conflict-safe by email so existing UUID rows keep their PK)
INSERT INTO public.profiles (
  id, email, role, first_name, last_name, full_name, phone, is_active
) VALUES
  ('admin-root', 'support@frashioncart.co.za', 'super_admin', 'Chief Operations', 'Executive', 'Chief Operations Executive', '+27 11 000 0000', TRUE),
  ('admin-finance', 'finance@frashioncart.co.za', 'admin', 'Marketplace Settlement', 'Officer', 'Marketplace Settlement Officer', '+27 11 000 0001', TRUE)
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, is_active = TRUE, updated_at = NOW();

INSERT INTO public.marketplace_settings (id, settings)
VALUES (
  'default',
  '{
    "platformCommissionRate": 10,
    "vatRate": 15,
    "enableCodPayments": true,
    "minOrderForFreeShipping": 1500
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- End of Supabase Migration
