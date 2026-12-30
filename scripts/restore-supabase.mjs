import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { decryptSensitiveVault } from "./backup-crypto.mjs";
import { APPLICATION_TABLES } from "./backup-supabase.mjs";

function dollarQuote(str, tag = "fc_restore_json") {
  let activeTag = tag;
  let i = 0;
  while (str.includes(`$${activeTag}$`)) {
    i += 1;
    activeTag = `${tag}_${i}`;
  }
  return `$${activeTag}$${str}$${activeTag}$`;
}

/**
 * Merges a sanitized 19-table backup JSON with its decrypted AES-256-GCM auth vault
 * and generates atomic parent-before-child SQL restoration statements.
 */
export function buildRestorationSql({ snapshot, encryptedVaultEnvelope = null, encryptionSecret = "" }) {
  if (!snapshot || typeof snapshot !== "object" || !snapshot.tables) {
    throw new Error("Invalid backup JSON snapshot: missing tables map.");
  }

  const missingTables = APPLICATION_TABLES.filter((t) => !Array.isArray(snapshot.tables[t]));
  if (missingTables.length > 0) {
    throw new Error(`Incomplete backup snapshot; missing tables: ${missingTables.join(", ")}`);
  }

  let decryptedVault = null;
  if (encryptedVaultEnvelope) {
    decryptedVault = decryptSensitiveVault(encryptedVaultEnvelope, encryptionSecret);
  } else if (snapshot.authVault?.encrypted) {
    throw new Error("Backup requires encrypted auth vault file and BACKUP_ENCRYPTION_KEY.");
  }

  const authProfileMap = new Map(
    (decryptedVault?.profilesAuth || []).map((entry) => [entry.id, entry]),
  );
  const unredactedResetTokens = Array.isArray(decryptedVault?.passwordResetTokens)
    ? decryptedVault.passwordResetTokens
    : null;
  const vaultRevokedSessions = Array.isArray(decryptedVault?.revokedSessions)
    ? decryptedVault.revokedSessions
    : null;

  const restoreOrder = Array.isArray(snapshot.restoreOrder) && snapshot.restoreOrder.length === APPLICATION_TABLES.length
    ? snapshot.restoreOrder
    : APPLICATION_TABLES;

  const lines = [
    "-- FrashionCart Disaster Recovery Restoration Script",
    "BEGIN;",
    "TRUNCATE TABLE public.profiles, public.marketplace_settings, public.revoked_sessions RESTART IDENTITY CASCADE;",
  ];

  for (const table of restoreOrder) {
    let rows = snapshot.tables[table] || [];
    if (table === "profiles" && authProfileMap.size > 0) {
      rows = rows.map((row) => {
        const sensitive = authProfileMap.get(row.id);
        return sensitive
          ? {
              ...row,
              ...(sensitive.password_hash ? { password_hash: sensitive.password_hash } : {}),
              ...(sensitive.bank_details ? { bank_details: sensitive.bank_details } : {}),
            }
          : row;
      });
    } else if (table === "password_reset_tokens" && unredactedResetTokens) {
      rows = unredactedResetTokens;
    } else if (table === "revoked_sessions" && vaultRevokedSessions && rows.length === 0) {
      rows = vaultRevokedSessions;
    }

    if (rows.length === 0) {
      lines.push(`-- ${table}: 0 rows`);
      continue;
    }

    lines.push(`-- Restoring ${rows.length} row(s) into public.${table}`);
    for (const row of rows) {
      const cols = Object.keys(row).filter(
        (col) => row[col] !== undefined && row[col] !== null && /^[a-z_][a-z0-9_]*$/.test(col),
      );
      if (cols.length === 0) continue;
      const colList = cols.map((c) => `"${c}"`).join(", ");
      const lit = dollarQuote(JSON.stringify(row));
      lines.push(
        `INSERT INTO public."${table}" (${colList}) SELECT ${colList} FROM jsonb_populate_record(NULL::public."${table}", ${lit}::jsonb);`,
      );
    }
  }

  lines.push("COMMIT;");
  return {
    sql: lines.join("\n"),
    restoredCounts: Object.fromEntries(
      restoreOrder.map((t) => {
        if (t === "password_reset_tokens" && unredactedResetTokens) return [t, unredactedResetTokens.length];
        if (t === "revoked_sessions" && vaultRevokedSessions) return [t, vaultRevokedSessions.length];
        return [t, (snapshot.tables[t] || []).length];
      }),
    ),
    recoveredSensitiveProfiles: authProfileMap.size,
  };
}

function main() {
  const backupFile = process.argv[2];
  const outSql = process.argv[3];
  if (!backupFile) {
    console.error("Usage: node scripts/restore-supabase.mjs <backup.json> [out.sql]");
    process.exit(1);
  }

  const resolvedJson = path.resolve(backupFile);
  const snapshot = JSON.parse(fs.readFileSync(resolvedJson, "utf8"));
  let vaultEnvelope = null;

  if (snapshot.authVault?.encrypted) {
    const vaultFileName = snapshot.authVault.file || path.basename(resolvedJson).replace(/\.json$/i, ".auth.enc");
    const vaultPath = path.join(path.dirname(resolvedJson), vaultFileName);
    if (!fs.existsSync(vaultPath)) {
      console.error(`Missing encrypted auth vault file: ${vaultPath}`);
      process.exit(1);
    }
    vaultEnvelope = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  }

  const { sql, restoredCounts, recoveredSensitiveProfiles } = buildRestorationSql({
    snapshot,
    encryptedVaultEnvelope: vaultEnvelope,
    encryptionSecret: process.env.BACKUP_ENCRYPTION_KEY || "",
  });

  if (outSql) {
    fs.writeFileSync(path.resolve(outSql), sql, "utf8");
    console.log(
      JSON.stringify({ ok: true, outSql: path.resolve(outSql), restoredCounts, recoveredSensitiveProfiles }, null, 2),
    );
  } else {
    process.stdout.write(sql);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
