-- ============================================================
-- FrashionCart S.A. — Development Seed Data
-- Creates standard demo categories, brand profile, and sample catalog items
-- ============================================================

-- Categories
insert into public.categories (name, slug, description, display_order)
values
  ('Women', 'women', 'Contemporary African women fashion', 1),
  ('Men', 'men', 'Refined menswear and tailoring', 2),
  ('Accessories', 'accessories', 'Handcrafted leather goods and jewelry', 3),
  ('Footwear', 'footwear', 'Artisanal footwear and boots', 4)
on conflict (name) do nothing;

-- System Settings
insert into public.system_settings (key, value, description)
values
  ('commission_default_rate', '{"rate": 10.0}'::jsonb, 'Default platform commission percentage'),
  ('vat_rate', '{"rate": 15.0, "inclusive": true}'::jsonb, 'South African standard VAT rate'),
  ('free_shipping_threshold', '{"zar": 1500.0}'::jsonb, 'Subtotal qualifying for free national delivery'),
  ('flat_shipping_fee', '{"zar": 120.0}'::jsonb, 'Flat standard shipping fee for orders under threshold')
on conflict (key) do nothing;
