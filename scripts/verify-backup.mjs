import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { decryptSensitiveVault } from "./backup-crypto.mjs";
import { APPLICATION_TABLES, LEGACY_TABLES } from "./backup-supabase.mjs";
import { buildRestorationSql } from "./restore-supabase.mjs";

/**
 * Verifies a generated sanitized backup JSON file and its paired AES-256-GCM .auth.enc vault
 * without ever printing secret keys, password hashes, bank details, or reset tokens.
 */
export function verifyBackupPair({ jsonPath, encryptionSecret }) {
  const resolvedJson = path.resolve(jsonPath);
  if (!fs.existsSync(resolvedJson)) {
    throw new Error(`Backup snapshot file not found: ${resolvedJson}`);
  }

  const jsonStat = fs.statSync(resolvedJson);
  if (!jsonStat.isFile() || jsonStat.size === 0) {
    throw new Error(`Backup snapshot file is empty or invalid: ${resolvedJson}`);
  }

  const rawJson = fs.readFileSync(resolvedJson, "utf8");
  const snapshot = JSON.parse(rawJson);

  if (snapshot.version !== 2) {
    throw new Error(`Unexpected backup snapshot version: ${String(snapshot.version)}`);
  }
  if (!snapshot.tables || typeof snapshot.tables !== "object") {
    throw new Error("Backup snapshot is missing tables map.");
  }
  if (!Array.isArray(snapshot.restoreOrder) || snapshot.restoreOrder.length !== APPLICATION_TABLES.length) {
    throw new Error(`Expected ${APPLICATION_TABLES.length} tables in restoreOrder.`);
  }

  for (const table of APPLICATION_TABLES) {
    if (!snapshot.restoreOrder.includes(table)) {
      throw new Error(`Missing table in restoreOrder: ${table}`);
    }
    const rows = snapshot.tables[table];
    if (!Array.isArray(rows)) {
      throw new Error(`Missing table array in backup snapshot: ${table}`);
    }
    if (rows.length !== snapshot.counts?.[table]) {
      throw new Error(`Row count mismatch on ${table}: array=${rows.length}, counts=${snapshot.counts?.[table]}`);
    }
  }

  // Ensure plaintext snapshot never contains unredacted credentials
  for (const prof of snapshot.tables.profiles) {
    if ("password_hash" in prof || "bank_details" in prof) {
      throw new Error("Security violation: plaintext snapshot contains profiles.password_hash or bank_details.");
    }
  }
  for (const tok of snapshot.tables.password_reset_tokens) {
    if (typeof tok.token !== "string" || !tok.token.startsWith("redacted:")) {
      throw new Error("Security violation: plaintext snapshot contains an unredacted password reset token.");
    }
  }

  if (snapshot.legacyTables) {
    for (const legacyTable of LEGACY_TABLES) {
      const lRows = snapshot.legacyTables[legacyTable];
      if (!Array.isArray(lRows) || lRows.length !== snapshot.legacyCounts?.[legacyTable]) {
        throw new Error(`Legacy table validation failed for ${legacyTable}.`);
      }
    }
  }

  if (!snapshot.authVault?.encrypted || !snapshot.authVault?.file) {
    throw new Error("Encrypted auth vault metadata is missing or encryption was disabled.");
  }

  const vaultPath = path.join(path.dirname(resolvedJson), snapshot.authVault.file);
  if (!fs.existsSync(vaultPath)) {
    throw new Error(`Encrypted auth vault file not found: ${vaultPath}`);
  }
  const vaultStat = fs.statSync(vaultPath);
  if (!vaultStat.isFile() || vaultStat.size === 0) {
    throw new Error(`Encrypted auth vault file is empty: ${vaultPath}`);
  }

  const vaultEnvelope = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  const decryptedVault = decryptSensitiveVault(vaultEnvelope, encryptionSecret);

  if (vaultEnvelope.manifestSha256 !== snapshot.authVault.manifestSha256) {
    throw new Error("Vault manifest SHA-256 does not match snapshot authVault metadata.");
  }

  const expectedCounts = snapshot.authVault.protectedCounts || {};
  if (
    (decryptedVault.profilesAuth?.length ?? -1) !== expectedCounts.profilesAuth ||
    (decryptedVault.passwordResetTokens?.length ?? -1) !== expectedCounts.passwordResetTokens ||
    (decryptedVault.revokedSessions?.length ?? -1) !== expectedCounts.revokedSessions
  ) {
    throw new Error("Decrypted vault record counts do not match snapshot protectedCounts.");
  }

  // Dry-run restoration SQL generation in memory (never prints SQL or executes against live DB)
  const { sql, restoredCounts } = buildRestorationSql({
    snapshot,
    encryptedVaultEnvelope: vaultEnvelope,
    encryptionSecret,
  });
  if (!sql.includes("BEGIN;") || !sql.includes("COMMIT;")) {
    throw new Error("Restoration SQL dry-run failed atomic transaction framing.");
  }

  return {
    ok: true,
    jsonFile: path.basename(resolvedJson),
    jsonBytes: jsonStat.size,
    vaultFile: path.basename(vaultPath),
    vaultBytes: vaultStat.size,
    tableCount: APPLICATION_TABLES.length,
    counts: restoredCounts,
    legacyIncluded: Boolean(snapshot.legacyTables),
    manifestSha256Prefix: String(snapshot.authVault.manifestSha256).slice(0, 12),
    protectedCounts: expectedCounts,
  };
}

function findLatestBackupJson(dir = path.resolve("backups")) {
  if (!fs.existsSync(dir)) {
    throw new Error(`Backup directory does not exist: ${dir}`);
  }
  const files = fs
    .readdirSync(dir)
    .filter((name) => /^frashioncart-backup-.*\.json$/i.test(name))
    .sort()
    .reverse();
  if (files.length === 0) {
    throw new Error(`No backup JSON files found in ${dir}`);
  }
  return path.join(dir, files[0]);
}

function main() {
  const targetArg = process.argv[2];
  const encryptionSecret = (process.env.BACKUP_ENCRYPTION_KEY || "").trim();
  if (!encryptionSecret) {
    console.error("Missing BACKUP_ENCRYPTION_KEY for encrypted vault verification.");
    process.exit(1);
  }

  const jsonPath = targetArg ? path.resolve(targetArg) : findLatestBackupJson();
  const summary = verifyBackupPair({ jsonPath, encryptionSecret });
  console.log(JSON.stringify(summary, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (err) {
    console.error("Backup verification failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
