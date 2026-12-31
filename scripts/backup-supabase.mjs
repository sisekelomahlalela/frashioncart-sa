import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { encryptSensitiveVault } from "./backup-crypto.mjs";

/**
 * All 19 core FrashionCart PostgreSQL tables ordered in parent-before-child
 * foreign-key restoration dependency order matching scripts/supabase-schema.sql.
 */
export const APPLICATION_TABLES = [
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
  "revoked_sessions",
  "password_reset_tokens",
];

/**
 * Legacy/portfolio tables co-located in the shared Supabase project (zero FK/code overlap
 * with FrashionCart). Backed up only when --include-legacy is requested for whole-project DR.
 */
export const LEGACY_TABLES = [
  "projects",
  "articles",
  "videos",
  "inquiries",
  "media",
  "profile",
  "settings",
  "subscribers",
  "ventures",
];

function redactTokenDigest(token) {
  const hash = crypto.createHash("sha256").update(String(token || ""), "utf8").digest("hex");
  return `redacted:${hash.slice(0, 24)}`;
}

/**
 * Separates raw authentication secrets into an encrypted vault while keeping a sanitized,
 * schema-complete 19-table JSON snapshot with zero plaintext password hashes or reset tokens.
 */
export function buildBackupArtifacts({
  tablesData,
  legacyData = null,
  projectUrl,
  encryptionSecret,
  createdAt = new Date().toISOString(),
  vaultFileName = "",
}) {
  const sanitizedTables = {};
  const counts = {};
  const sensitiveProfiles = [];
  const rawResetTokens = [];
  const revokedSessions = [];

  for (const table of APPLICATION_TABLES) {
    const rows = Array.isArray(tablesData?.[table]) ? tablesData[table] : [];
    counts[table] = rows.length;

    if (table === "profiles") {
      sanitizedTables[table] = rows.map((row) => {
        const { password_hash, bank_details, ...rest } = row;
        if (password_hash || bank_details) {
          sensitiveProfiles.push({
            id: row.id,
            email: row.email,
            ...(password_hash ? { password_hash } : {}),
            ...(bank_details ? { bank_details } : {}),
          });
        }
        return rest;
      });
    } else if (table === "password_reset_tokens") {
      sanitizedTables[table] = rows.map((row) => {
        rawResetTokens.push({ ...row });
        return {
          ...row,
          token: redactTokenDigest(row.token),
        };
      });
    } else if (table === "revoked_sessions") {
      sanitizedTables[table] = rows.map((row) => {
        revokedSessions.push({ ...row });
        return { ...row };
      });
    } else {
      sanitizedTables[table] = rows;
    }
  }

  let encryptedVault = null;
  if (encryptionSecret) {
    encryptedVault = encryptSensitiveVault(
      {
        createdAt,
        projectUrl,
        profilesAuth: sensitiveProfiles,
        passwordResetTokens: rawResetTokens,
        revokedSessions,
      },
      encryptionSecret,
    );
  }

  const snapshot = {
    version: 2,
    createdAt,
    projectUrl,
    restoreOrder: [...APPLICATION_TABLES],
    tables: sanitizedTables,
    counts,
    ...(legacyData
      ? {
          legacyRestoreOrder: [...LEGACY_TABLES],
          legacyTables: Object.fromEntries(
            LEGACY_TABLES.map((t) => [t, Array.isArray(legacyData[t]) ? legacyData[t] : []]),
          ),
          legacyCounts: Object.fromEntries(
            LEGACY_TABLES.map((t) => [t, Array.isArray(legacyData[t]) ? legacyData[t].length : 0]),
          ),
        }
      : {}),
    authVault: encryptedVault
      ? {
          encrypted: true,
          file: vaultFileName || null,
          format: encryptedVault.format,
          algorithm: encryptedVault.algorithm,
          manifestSha256: encryptedVault.manifestSha256,
          protectedCounts: {
            profilesAuth: sensitiveProfiles.length,
            passwordResetTokens: rawResetTokens.length,
            revokedSessions: revokedSessions.length,
          },
        }
      : {
          encrypted: false,
          warning:
            "Generated without BACKUP_ENCRYPTION_KEY (--sanitized-only). password_hash and raw password_reset_tokens were omitted.",
        },
  };

  return { snapshot, encryptedVault };
}

async function fetchTableRows(sb, tableNames) {
  const result = {};
  for (const table of tableNames) {
    const { data, error } = await sb.from(table).select("*");
    if (error) {
      throw new Error(`Backup read failed on public.${table}: ${error.message}`);
    }
    result[table] = Array.isArray(data) ? data : [];
  }
  return result;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const includeLegacy = args.has("--include-legacy");
  const sanitizedOnly = args.has("--sanitized-only");

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const encryptionSecret = (process.env.BACKUP_ENCRYPTION_KEY || "").trim();

  if (!url || !key) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }
  if (!encryptionSecret && !sanitizedOnly) {
    console.error(
      "Missing BACKUP_ENCRYPTION_KEY. Set BACKUP_ENCRYPTION_KEY (>=16 chars) to encrypt sensitive auth data, or pass --sanitized-only explicitly.",
    );
    process.exit(1);
  }

  const sb = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  const tablesData = await fetchTableRows(sb, APPLICATION_TABLES);
  const legacyData = includeLegacy ? await fetchTableRows(sb, LEGACY_TABLES) : null;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.resolve("backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const jsonFileName = `frashioncart-backup-${stamp}.json`;
  const vaultFileName = encryptionSecret ? `frashioncart-backup-${stamp}.auth.enc` : "";

  const { snapshot, encryptedVault } = buildBackupArtifacts({
    tablesData,
    legacyData,
    projectUrl: url,
    encryptionSecret: encryptionSecret || undefined,
    vaultFileName,
  });

  const jsonPath = path.join(backupDir, jsonFileName);
  fs.writeFileSync(jsonPath, JSON.stringify(snapshot, null, 2), "utf8");

  let vaultPath = null;
  if (encryptedVault && vaultFileName) {
    vaultPath = path.join(backupDir, vaultFileName);
    fs.writeFileSync(vaultPath, JSON.stringify(encryptedVault, null, 2), "utf8");
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        filePath: jsonPath,
        vaultPath,
        tableCount: APPLICATION_TABLES.length,
        counts: snapshot.counts,
        legacyIncluded: includeLegacy,
        ...(snapshot.legacyCounts ? { legacyCounts: snapshot.legacyCounts } : {}),
        encryptedAuthVault: Boolean(encryptedVault),
      },
      null,
      2,
    ),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error("Backup failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
