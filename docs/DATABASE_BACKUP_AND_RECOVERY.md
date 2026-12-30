# FrashionCart S.A. — Database Backup, Retention & Recovery Strategy

## 1. Current Infrastructure Baseline (`jlusynotqtzedcjvjajq.supabase.co`)
- **Database Engine:** PostgreSQL 15+ (Supabase Managed, `19` core FrashionCart tables + `17` custom indexes + `32` RLS policies + `5` atomic/helper SQL functions).
- **Current Tier Limitation:** Supabase **Free Plan** does **not** include automated scheduled daily backups or Point-in-Time Recovery (PITR).
- **Co-Located Legacy Tables (Shared Project Assessment):** Live project `jlusynotqtzedcjvjajq.public` also hosts `9` pre-existing portfolio/CMS tables outside [supabase-schema.sql](./supabase-schema.sql): `articles`, `inquiries` (`3` rows), `media`, `profile`, `projects`, `settings`, `subscribers`, `ventures`, and `videos`. They have **zero** foreign-key dependencies or backend code references to FrashionCart. Default FrashionCart backups cover the `19` marketplace tables cleanly; passing `--include-legacy` exports all `9` legacy tables into a separate `legacyTables` archive section without mixing schemas during marketplace recovery.

---

## 2. Tiered Backup Architecture

| Backup Layer | Mechanism | Frequency | Retention | RPO / RTO |
| :--- | :--- | :--- | :--- | :--- |
| **Layer 1 (Recommended Production):** Supabase Pro Daily Backups | Managed physical snapshot (`Supabase Pro Plan`) | Daily (every 24h) | 7 days (30 days with PITR) | RPO ≤ 24h (or ≤ 5 min PITR) / RTO ~15–30 min |
| **Layer 2 (Active Automated Logical + Encrypted Vault):** `scripts/backup-supabase.mjs` | Exports all `19` FrashionCart tables in topological FK order into sanitized `.json` **plus** AES-256-GCM encrypted `.auth.enc` vault (`profiles.password_hash`, `profiles.bank_details`, raw `password_reset_tokens`, `revoked_sessions`) | Every 6 hours (CI/operator runner) + Pre-Migration | 30 days daily + 12 months monthly financial ledger archives | RPO ≤ 6h / RTO ~20 min |
| **Layer 3 (Schema & Migration Source of Truth):** Versioned SQL | `scripts/supabase-schema.sql` wrapped in atomic `BEGIN; ... COMMIT;` | Per schema release | Unlimited (Git history) | Immediate schema rebuild |

---

## 3. Authenticated Encryption & Key Handling
- **Cipher:** `aes-256-gcm` with 12-byte random IV, 16-byte authentication tag, AAD (`frashioncart-backup-v1`), SHA-256 plaintext manifest verification, and per-backup 16-byte salt (`hkdf-sha256` for 64-hex 256-bit keys or `scrypt` for passphrases).
- **Separate Key Storage:** `BACKUP_ENCRYPTION_KEY` is supplied only at runtime via environment/secret manager and **never** written into `.json` snapshots, `.auth.enc` vaults, logs, or Git.
- **Git Exclusion:** `.gitignore` ignores `backups/`, `*.auth.enc`, and `*.backup.key`. Plaintext snapshots never contain `profiles.password_hash`, `profiles.bank_details`, or raw `password_reset_tokens.token` (replaced with `redacted:<sha256>`).
- **Session Revocation Preservation:** `revoked_sessions` is captured in both the backup snapshot and the encrypted `.auth.enc` vault so logged-out `fc_session` JTIs remain blocked after recovery.

---

## 4. Non-Destructive Backup & Recovery Procedure

### Creating a Backup
Run from an operator/CI environment with network access to Supabase PostgreSQL/REST (`BACKUP_ENCRYPTION_KEY` >= 16 chars, or 64-hex 256-bit key):

```bash
BACKUP_ENCRYPTION_KEY="<secret-from-vault>" node --env-file=.env.local scripts/backup-supabase.mjs
# Include the 9 co-located legacy portfolio tables in a separate archive section:
BACKUP_ENCRYPTION_KEY="<secret-from-vault>" node --env-file=.env.local scripts/backup-supabase.mjs --include-legacy
```

- Writes `backups/frashioncart-backup-<timestamp>.json` and `backups/frashioncart-backup-<timestamp>.auth.enc`.

### Restoring to an Isolated Target
1. **Provision Isolated Target:** Never overwrite live Production without taking a fresh pre-restore snapshot first.
2. **Apply Authoritative Schema:** Execute `scripts/supabase-schema.sql` (`19` tables, `32` RLS policies, `5` functions).
3. **Reconstruct Authenticated SQL in FK Dependency Order:**
   Order enforced by `scripts/restore-supabase.mjs` (`APPLICATION_TABLES`):
   `profiles` → `seller_applications` → `categories` → `marketplace_settings` → `products` → `orders` → `order_items` → `payment_transactions` → `return_requests` → `product_reviews` → `seller_payouts` → `support_tickets` → `direct_threads` → `direct_messages` → `admin_audit_logs` → `email_logs` → `staff_members` → `revoked_sessions` → `password_reset_tokens`.

```bash
BACKUP_ENCRYPTION_KEY="<secret-from-vault>" node scripts/restore-supabase.mjs backups/frashioncart-backup-<timestamp>.json restore.sql
psql "<target-db-url>" -v ON_ERROR_STOP=1 -f restore.sql
```

4. **Post-Recovery Gate Verification:**
   - Run `GET /api/health/db` (must return `200 {"ok":true,"connected":true}`).
   - Verify all `19` table row counts against `snapshot.counts` and confirm `revoked_sessions` / `profiles.password_hash` restored.
   - Verify RLS enforcement (`SET LOCAL ROLE anon` returns `0` rows from private tables).
   - Shred temporary plaintext `restore.sql` immediately after applying.
