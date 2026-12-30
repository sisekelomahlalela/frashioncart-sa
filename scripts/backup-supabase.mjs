import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const TABLES = [
  "profiles",
  "seller_applications",
  "categories",
  "marketplace_settings",
  "products",
  "orders",
  "order_items",
  "payment_transactions",
  "return_requests",
  "product_reviews",
  "seller_payouts",
  "support_tickets",
  "direct_threads",
  "direct_messages",
  "admin_audit_logs",
  "email_logs",
  "staff_members",
];

async function main() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }

  const sb = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  const snapshot = {
    createdAt: new Date().toISOString(),
    projectUrl: url,
    tables: {},
    counts: {},
  };

  for (const table of TABLES) {
    const { data, error } = await sb.from(table).select("*");
    if (error) {
      throw new Error(`Backup read failed on public.${table}: ${error.message}`);
    }
    const rows = Array.isArray(data) ? data : [];
    // Never write password hashes into unencrypted backup summaries
    const sanitized =
      table === "profiles"
        ? rows.map(({ password_hash: _ph, ...rest }) => rest)
        : rows;
    snapshot.tables[table] = sanitized;
    snapshot.counts[table] = sanitized.length;
  }

  const backupDir = path.resolve("backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const filePath = path.join(
    backupDir,
    `frashioncart-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), "utf8");
  console.log(JSON.stringify({ ok: true, filePath, counts: snapshot.counts }, null, 2));
}

main().catch((err) => {
  console.error("Backup failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
