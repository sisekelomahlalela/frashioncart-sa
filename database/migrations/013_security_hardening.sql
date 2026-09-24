-- FrashionCart S.A. Migration 013: defense-in-depth hardening

-- Views must evaluate underlying table RLS for callers. This prevents a view
-- from becoming an accidental bypass around seller/customer policies.
alter view public.product_storefront_view set (security_invoker = true);
alter view public.seller_dashboard_view set (security_invoker = true);

-- Materialized views are not customer-facing query surfaces.
revoke all on public.trending_products_mv from anon, authenticated;

-- Never allow untrusted clients to invoke internal maintenance/notification
-- functions. They are called by triggers or trusted server jobs.
revoke all on function public.refresh_trending_products() from public, anon, authenticated;
revoke all on function public.send_notification(uuid, notification_type, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.send_notification(uuid, notification_type, text, text, jsonb) to service_role;
grant execute on function public.refresh_trending_products() to service_role;

-- Product and brand uploads are only available to verified sellers. SVG is
-- intentionally excluded because public SVG rendering can carry active markup.
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('brand-logos', 'product-images');

-- Replace seller upload policies with approved-seller checks.
drop policy if exists "product_images_seller_upload" on storage.objects;
create policy "product_images_approved_seller_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "product_images_seller_manage" on storage.objects;
create policy "product_images_approved_seller_manage" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'product-images'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "brand_logos_seller_write" on storage.objects;
create policy "brand_logos_approved_seller_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'brand-logos'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "brand_logos_seller_update" on storage.objects;
create policy "brand_logos_approved_seller_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'brand-logos'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'brand-logos'
    and public.owns_approved_seller_profile((storage.foldername(name))[1]::uuid)
  );

-- Only admins may change verification state; owners can edit application
-- information but cannot approve, suspend, or reject themselves.
drop policy if exists "seller_profiles_update_own_limited" on public.seller_profiles;
create policy "seller_profiles_update_own_limited" on public.seller_profiles
  for update to authenticated
  using (profile_id = auth.uid())
  with check (
    profile_id = auth.uid()
    and status = (select status from public.seller_profiles where profile_id = auth.uid())
    and approved_at is not distinct from (select approved_at from public.seller_profiles where profile_id = auth.uid())
    and approved_by is not distinct from (select approved_by from public.seller_profiles where profile_id = auth.uid())
    and rejection_reason is not distinct from (select rejection_reason from public.seller_profiles where profile_id = auth.uid())
    and commission_rate = (select commission_rate from public.seller_profiles where profile_id = auth.uid())
  );
