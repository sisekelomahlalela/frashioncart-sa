-- ==============================================================================
-- FRASHIONCART S.A. — DATABASE CLEAN SLATE RESET MIGRATION
-- Use in Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- This performs a comprehensive, dependency-aware reset of all application data,
-- returning the database to a genuinely fresh installation state.
-- ==============================================================================

BEGIN;

-- 1. Remove all transactional line items & orders
DELETE FROM public.order_items;
DELETE FROM public.orders;

-- 2. Remove all return and dispute requests
DELETE FROM public.return_requests;

-- 3. Remove all product reviews & ratings
DELETE FROM public.product_reviews;

-- 4. Remove all seller onboarding applications
DELETE FROM public.seller_applications;

-- 5. Remove all catalog products
DELETE FROM public.products;

-- 6. Clean profiles while preserving official administrative accounts
DELETE FROM public.profiles
WHERE email NOT IN (
  'support@frashioncart.co.za',
  'finance@frashioncart.co.za'
);

-- 7. Ensure official root administrator profile is provisioned in clean state
INSERT INTO public.profiles (
  id,
  email,
  role,
  first_name,
  last_name,
  full_name,
  phone,
  is_active
) VALUES (
  'admin-root',
  'support@frashioncart.co.za',
  'super_admin',
  'Chief Operations',
  'Executive',
  'Chief Operations Executive',
  '+27 11 000 0000',
  TRUE
) ON CONFLICT (email) DO UPDATE SET
  role = 'super_admin',
  seller_status = NULL,
  brand_status = NULL,
  seller_profile_id = NULL,
  seller_application_id = NULL,
  seller_application_status = NULL;

-- 8. Clean audit logs and record the clean slate initialization
DELETE FROM public.admin_audit_logs;

INSERT INTO public.admin_audit_logs (
  id,
  timestamp,
  actor_id,
  actor_email,
  actor_name,
  actor_role,
  category,
  action,
  details
) VALUES (
  'aud-clean-slate-init',
  NOW(),
  'admin-root',
  'support@frashioncart.co.za',
  'Chief Operations Executive',
  'super_admin',
  'auth',
  'DATABASE_CLEAN_SLATE_RESET',
  'Comprehensive database data reset executed. All development and testing data removed; fresh installation state established.'
);

COMMIT;
