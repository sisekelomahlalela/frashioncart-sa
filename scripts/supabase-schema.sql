-- ==============================================================================
-- FRASHIONCART S.A. — OFFICIAL SUPABASE SCHEMA MIGRATION
-- Multi-Vendor South African Fashion Marketplace Database Schema
-- Run this script in your Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- ==============================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Create PROFILES table (Customers, Sellers, Administrators)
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
  brand_name TEXT,
  brand_location TEXT,
  brand_tagline TEXT,
  brand_status TEXT CHECK (brand_status IN ('pending', 'approved', 'rejected', NULL)),
  seller_status TEXT CHECK (seller_status IN ('pending', 'under_review', 'action_required', 'approved', 'rejected', 'suspended', NULL)),
  seller_profile_id TEXT,
  seller_application_id TEXT,
  seller_application_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  is_new BOOLEAN NOT NULL DEFAULT FALSE,
  trending BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3, 2) DEFAULT 5.00,
  discount_pct NUMERIC(5, 2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Create ORDERS table
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('payfast', 'yoco', 'card', 'eft', 'cod')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal NUMERIC(10, 2) NOT NULL,
  shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL,
  coupon_code TEXT,
  notes TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL,
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  commission_amount NUMERIC(10, 2) NOT NULL,
  seller_earning NUMERIC(10, 2) NOT NULL,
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
  order_id TEXT NOT NULL REFERENCES public.orders(id),
  order_number TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  size TEXT,
  color TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  reason TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'collection_scheduled', 'in_transit', 'received', 'refunded', 'declined')),
  refund_amount NUMERIC(10, 2) NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  courier TEXT,
  waybill_number TEXT
);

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

-- 9. Create ADMIN_AUDIT_LOGS table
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
  ip_address TEXT
);

-- 10. Create Indexes for High Performance Queries
CREATE INDEX IF NOT EXISTS idx_products_brand_slug ON public.products(brand_slug);
CREATE INDEX IF NOT EXISTS idx_products_owner_id ON public.products(owner_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON public.orders(placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_seller_id ON public.order_items(seller_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_return_requests_customer_id ON public.return_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON public.product_reviews(product_id);

-- 11. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- 12. Create Permissive Policies for Web Client Access
-- Products: Anyone can read active products; sellers/admins can insert/update
CREATE POLICY "Public can view active products" ON public.products FOR SELECT USING (status = 'active');
CREATE POLICY "Sellers can manage products" ON public.products FOR ALL USING (true) WITH CHECK (true);

-- Orders: Customers can view/create orders; sellers can view item orders; admins view all
CREATE POLICY "Anyone can create orders" ON public.orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can view relevant orders" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Users can manage orders" ON public.orders FOR ALL USING (true);

-- Order Items
CREATE POLICY "Order items access" ON public.order_items FOR ALL USING (true) WITH CHECK (true);

-- Profiles
CREATE POLICY "Public read profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Profiles update" ON public.profiles FOR ALL USING (true) WITH CHECK (true);

-- Seller Applications
CREATE POLICY "Applications access" ON public.seller_applications FOR ALL USING (true) WITH CHECK (true);

-- Reviews
CREATE POLICY "Public read reviews" ON public.product_reviews FOR SELECT USING (status = 'published');
CREATE POLICY "Insert reviews" ON public.product_reviews FOR INSERT WITH CHECK (true);

-- Return Requests
CREATE POLICY "Return requests access" ON public.return_requests FOR ALL USING (true) WITH CHECK (true);

-- Audit logs
CREATE POLICY "Audit logs access" ON public.admin_audit_logs FOR ALL USING (true) WITH CHECK (true);

-- 13. Seed Root Administrators (Matches seeded auth governance)
INSERT INTO public.profiles (
  id, email, role, first_name, last_name, full_name, phone, is_active
) VALUES 
  ('admin-root', 'support@frashioncart.co.za', 'super_admin', 'Chief Operations', 'Executive', 'Chief Operations Executive', '+27 11 000 0000', true),
  ('admin-finance', 'finance@frashioncart.co.za', 'admin', 'Marketplace Settlement', 'Officer', 'Marketplace Settlement Officer', '+27 11 000 0001', true)
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, updated_at = NOW();

-- End of Supabase Migration
