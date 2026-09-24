# FrashionCart S.A. — Database Architecture & Migrations

This directory contains the authoritative PostgreSQL migrations, security policies, triggers, and seed scripts for the FrashionCart multi-vendor luxury fashion marketplace.

---

## Migration Index (`/database/migrations`)

| Migration File                                 | Domain        | Responsibility                                              |
| ---------------------------------------------- | ------------- | ----------------------------------------------------------- |
| `000_supabase_stub_for_local_testing.sql`      | Local Sandbox | Stub types for local development environments               |
| `001_customer_profiles.sql`                    | Identity      | Customer profile schema and identity extensions             |
| `001_enums.sql`                                | Schema        | Global PostgreSQL enums (`user_role`, `order_status`, etc.) |
| `002_core_identity_tables.sql`                 | Identity      | Core identity, seller profiles, and brand relations         |
| `002_customer_addresses.sql`                   | Identity      | Customer delivery and billing address models                |
| `003_catalog_tables.sql`                       | Catalog       | Categories, products, variants, and inventory               |
| `003_customer_preferences.sql`                 | Engagement    | Customer styling and notification preferences               |
| `004_commerce_tables.sql`                      | Commerce      | Carts, orders, order items, payments, commissions           |
| `004_customer_security.sql`                    | Security      | Customer session tracking and security audit log            |
| `005_engagement_system_tables.sql`             | Engagement    | Reviews, favorites, wishlists, reports                      |
| `006_indexes.sql`                              | Performance   | B-tree and composite indexes on foreign keys                |
| `007_customer_activity_logs.sql`               | Audit         | Audit logging and activity telemetry                        |
| `007_functions_triggers.sql`                   | Engine        | Stock deduction triggers, commission calculation RPCs       |
| `008_customer_id_generator.sql`                | Identity      | Sequential format generator for customer identifiers        |
| `008_rls_enable_and_helpers.sql`               | Security      | RLS enablement across all 37 tables + security definers     |
| `009_rls_policies.sql`                         | Security      | Core Row Level Security policies (Customer/Seller/Admin)    |
| `010_storage.sql`                              | Storage       | Bucket policies for brand logos and product imagery         |
| `011_views.sql`                                | Analytics     | Storefront views and seller dashboard views                 |
| `012_security_brand_onboarding.sql`            | Security      | Secure brand onboarding and service-role RPC restrictions   |
| `013_security_hardening.sql`                   | Hardening     | Defense-in-depth RLS hardening and commission lock          |
| `014_account_onboarding_and_welcome_email.sql` | Outbox        | Account email outbox and database event triggers            |

---

## Key Database Guarantees

1. **Inventory Atomicity**: Stock deduction triggers enforce `check (quantity_available >= 0)` on the database row. Race conditions safely fail without negative overselling.
2. **Price Tampering Protection**: Orders derive product unit prices from `products` and `product_variants` tables inside the atomic `create_order` RPC.
3. **10% Platform Commission**: Computed via `calculate_commission_on_order_item` trigger and recorded to `commissions` ledger.
4. **Row-Level Security (RLS)**: Enforced across all 37 tables, strictly isolating customers and sellers from unauthorized data modification.
