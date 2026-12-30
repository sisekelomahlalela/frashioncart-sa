# FrashionCart S.A. — Database Backup, Retention & Recovery Strategy

## 1. Current Infrastructure Baseline (`jlusynotqtzedcjvjajq.supabase.co`)
- **Database Engine:** PostgreSQL 15+ (Supabase Managed, `17` core FrashionCart tables + `15` custom indexes + `32` RLS policies + `5` atomic/helper SQL functions).
- **Current Tier Limitation:** Supabase **Free Plan** does **not** include automated scheduled daily backups or Point-in-Time Recovery (PITR).

---

## 2. Tiered Backup Architecture

| Backup Layer | Mechanism | Frequency | Retention | RPO / RTO |
| :--- | :--- | :--- | :--- | :--- |
| **Layer 1 (Recommended Production):** Supabase Pro Daily Backups | Managed physical snapshot (`Supabase Pro Plan`) | Daily (every 24h) | 7 days (30 days with PITR) | RPO ≤ 24h (or ≤ 5 min PITR) / RTO ~15–30 min |
| **Layer 2 (Active Automated Logical Backup):** `scripts/backup-supabase.mjs` / `pg_dump` | Logical export of all 17 FrashionCart tables into encrypted off-site artifact / S3 / GitHub Action artifact | Every 6 hours (via scheduled CI workflow) + Pre-Migration | 30 days daily + 12 months monthly financial ledger archives | RPO ≤ 6h / RTO ~20 min |
| **Layer 3 (Schema & Migration Source of Truth):** Versioned SQL | `scripts/supabase-schema.sql` wrapped in atomic `BEGIN; ... COMMIT;` | Per schema release | Unlimited (Git history) | Immediate schema rebuild |

---

## 3. Financial & Statutory Record Preservation
Under South African consumer protection and financial/tax audit requirements:
- `orders`, `order_items`, `payment_transactions`, `seller_payouts`, `return_requests`, and `admin_audit_logs` use `ON DELETE RESTRICT` or POPIA anonymization (`deleted+<id>@redacted.frashioncart.local`), never hard-deleting settled transactions.
- Deleting a product referenced in `order_items` archives the product (`moderation_status = 'rejected'`, `stock = 0`) instead of removing historical order references.

---

## 4. Non-Destructive Logical Backup Procedure
Run from a secure operator workstation or CI runner configured with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`:

```bash
node --env-file=.env.local scripts/backup-supabase.mjs
```

- Writes timestamped JSON snapshot to gitignored `backups/frashioncart-<timestamp>.json`.
- Verifies non-empty table readability and logs exact row counts per table without printing credentials.

---

## 5. Recovery & Restore Verification Procedure
1. **Provision Isolated Staging Target:** Never restore directly over live Production without taking a pre-restore snapshot first.
2. **Apply Authoritative Schema:** Execute `scripts/supabase-schema.sql` cleanly in SQL Editor (`BEGIN; ... COMMIT;`).
3. **Replay Logical Backup / Physical Snapshot:**
   - Physical (Supabase Pro): Supabase Dashboard → Database → Backups → Restore to point-in-time / daily snapshot.
   - Logical (`psql` / REST restore): Upsert `profiles` → `seller_applications` → `categories` → `marketplace_settings` → `products` → `orders` → `order_items` → `payment_transactions` → `return_requests` → `seller_payouts` → `support_tickets` → `direct_threads` → `direct_messages` → `admin_audit_logs` → `email_logs` in foreign-key topological order.
4. **Post-Recovery Gate Verification:**
   - Run `GET /api/health/db` (must return `200 {"ok":true,"connected":true}`).
   - Verify row counts against pre-restore manifest (`orders`, `order_items`, `payment_transactions`, `admin_audit_logs`).
   - Run `SET LOCAL ROLE anon` RLS checks verifying `0` exposed private rows.
   - Run monthly non-destructive restore drill against staging/branch database and record sign-off in operations log.
