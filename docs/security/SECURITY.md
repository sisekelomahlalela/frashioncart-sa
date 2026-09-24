# FrashionCart S.A. — Security Architecture & Threat Mitigation

This document details the security model, policies, and threat mitigations implemented across the platform.

---

## 1. Secrets Management & Exposure Protection

- **Public Variables**: Only variables prefixed with `VITE_` or `NEXT_PUBLIC_` with public exposure scope (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) are permitted in the client bundle.
- **Private Variables**: Server-side credentials must never be committed to source code or bundled into client assets:
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `PAYFAST_PASSPHRASE`
  - `YOCO_SECRET_KEY`
  - `EMAIL_API_KEY`
  - `ACCOUNT_EMAIL_WEBHOOK_SECRET`

---

## 2. Row Level Security (RLS) Guarantees

RLS is enabled across all 37 database tables. Key enforcement points:

1. **Orders (`public.orders`)**:
   - Customers may only query orders where `customer_id = auth.uid()`.
   - Sellers may only view line items (`public.order_items`) associated with their own `seller_id`.
   - Direct status updates by customers or sellers are blocked; transitions occur via the backend service role or admin.
2. **Profiles (`public.profiles`)**:
   - `profiles_update_own` prevents self-escalation by ensuring `role = (select role from public.profiles where id = auth.uid())`.
   - `profiles_insert_customer_only` enforces that new users can only be registered with the `customer` role.
3. **Seller Profiles (`public.seller_profiles`)**:
   - Sellers cannot self-approve or modify their own `commission_rate`.
   - Updates to verification state require platform administrator privileges.

---

## 3. Financial Integrity & Payment Defenses

1. **Price Tampering Protection**:
   - Orders cannot be submitted with client-manipulated unit prices. The database function `create_order` looks up catalog prices directly from `public.products` and `public.product_variants`.
2. **Payment Amount Verification (Wrong Amount Attack)**:
   - The `payment-verify` Edge Function fetches the authoritative `total_amount` from `orders` and rejects webhooks where `Math.abs(order.total_amount - webhook.grossAmount) > 0.05`.
3. **Idempotency & Replay Defense**:
   - Webhook events are checked against the `payments` table. Replayed events for an already `paid` order return an idempotent HTTP 200 without duplicating order items or commission entries.
4. **Inventory Concurrency Protection**:
   - The `deduct_inventory_on_order_item` trigger runs inside an atomic transaction with `check (quantity_available >= 0)`. Race conditions cleanly abort the second transaction, preventing negative stock.
