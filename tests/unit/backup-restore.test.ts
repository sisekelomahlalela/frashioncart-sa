import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import yaml from "js-yaml";
import { describe, expect, it } from "vitest";
import { decryptSensitiveVault, encryptSensitiveVault } from "../../scripts/backup-crypto.mjs";
import { APPLICATION_TABLES, LEGACY_TABLES, buildBackupArtifacts } from "../../scripts/backup-supabase.mjs";
import { buildRestorationSql } from "../../scripts/restore-supabase.mjs";
import { verifyBackupPair } from "../../scripts/verify-backup.mjs";

const TEST_KEY_HEX = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function buildSampleTables() {
  const base = Object.fromEntries(APPLICATION_TABLES.map((t) => [t, []]));
  base.profiles = [
    {
      id: "usr_buyer_1",
      email: "buyer@test.local",
      role: "customer",
      first_name: "Test",
      last_name: "Buyer",
      full_name: "Test Buyer",
      is_active: true,
      password_hash: "scrypt$testSalt$secretPasswordHashValue123456",
      bank_details: { accountHolder: "Test Buyer", accountNumber: "1234567890" },
      addresses: [],
    },
  ];
  base.revoked_sessions = [
    { token_jti: "jti_revoked_1", expires_at: "2027-01-01T00:00:00.000Z" },
    { token_jti: "jti_revoked_2", expires_at: "2027-01-02T00:00:00.000Z" },
  ];
  base.password_reset_tokens = [
    {
      token: "reset_raw_secret_token_abc123",
      user_id: "usr_buyer_1",
      email: "buyer@test.local",
      expires_at: "2027-01-01T01:00:00.000Z",
    },
  ];
  return base;
}

describe("Backup coverage, AES-256-GCM auth vault & restoration order", () => {
  it("covers all 19 application tables including revoked_sessions & password_reset_tokens without leaking secrets in JSON", () => {
    expect(APPLICATION_TABLES).toHaveLength(19);
    expect(APPLICATION_TABLES).toContain("revoked_sessions");
    expect(APPLICATION_TABLES).toContain("password_reset_tokens");
    expect(LEGACY_TABLES).toHaveLength(9);

    const { snapshot, encryptedVault } = buildBackupArtifacts({
      tablesData: buildSampleTables(),
      projectUrl: "https://example.supabase.co",
      encryptionSecret: TEST_KEY_HEX,
      vaultFileName: "test-backup.auth.enc",
    });

    const jsonText = JSON.stringify(snapshot);
    expect(jsonText).not.toContain("secretPasswordHashValue123456");
    expect(jsonText).not.toContain("1234567890");
    expect(jsonText).not.toContain("reset_raw_secret_token_abc123");
    expect(jsonText).not.toContain(TEST_KEY_HEX);

    expect(snapshot.counts.profiles).toBe(1);
    expect(snapshot.counts.revoked_sessions).toBe(2);
    expect(snapshot.counts.password_reset_tokens).toBe(1);
    expect(snapshot.authVault.encrypted).toBe(true);
    expect(encryptedVault?.algorithm).toBe("aes-256-gcm");
  });

  it("fails closed on wrong key or tampered AES-256-GCM tag/ciphertext", () => {
    const vault = encryptSensitiveVault({ hello: "secret" }, "strong-passphrase-example-2026");
    expect(decryptSensitiveVault(vault, "strong-passphrase-example-2026")).toEqual({ hello: "secret" });

    expect(() => decryptSensitiveVault(vault, "wrong-passphrase-example-2026")).toThrow();

    const tampered = {
      ...vault,
      ciphertext: Buffer.from("tampered-ciphertext").toString("base64"),
    };
    expect(() => decryptSensitiveVault(tampered, "strong-passphrase-example-2026")).toThrow();
  });

  it("reconstructs restoration SQL preserving password_hash, raw reset tokens, revoked sessions & optional legacy tables", () => {
    const legacyData = Object.fromEntries(LEGACY_TABLES.map((t) => [t, []]));
    legacyData.inquiries = [{ id: "inq_1", email: "lead@example.com" }];

    const { snapshot, encryptedVault } = buildBackupArtifacts({
      tablesData: buildSampleTables(),
      legacyData,
      projectUrl: "https://example.supabase.co",
      encryptionSecret: TEST_KEY_HEX,
      vaultFileName: "test-backup.auth.enc",
    });

    expect(snapshot.legacyCounts?.inquiries).toBe(1);

    const { sql, restoredCounts, recoveredSensitiveProfiles } = buildRestorationSql({
      snapshot,
      encryptedVaultEnvelope: encryptedVault,
      encryptionSecret: TEST_KEY_HEX,
    });

    expect(recoveredSensitiveProfiles).toBe(1);
    expect(restoredCounts.revoked_sessions).toBe(2);
    expect(restoredCounts.password_reset_tokens).toBe(1);
    expect(sql).toContain('INSERT INTO public."profiles"');
    expect(sql).toContain("secretPasswordHashValue123456");
    expect(sql).toContain("reset_raw_secret_token_abc123");
    expect(sql).toContain("jti_revoked_1");
  });

  it("verifies disk backup JSON + .auth.enc pair cleanly and fails closed on tampering or plaintext leaks", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fc-verify-backup-"));
    try {
      const jsonFile = "frashioncart-backup-test.json";
      const vaultFile = "frashioncart-backup-test.auth.enc";
      const { snapshot, encryptedVault } = buildBackupArtifacts({
        tablesData: buildSampleTables(),
        projectUrl: "https://example.supabase.co",
        encryptionSecret: TEST_KEY_HEX,
        vaultFileName: vaultFile,
      });

      const jsonPath = path.join(tmpDir, jsonFile);
      const vaultPath = path.join(tmpDir, vaultFile);
      fs.writeFileSync(jsonPath, JSON.stringify(snapshot, null, 2), "utf8");
      fs.writeFileSync(vaultPath, JSON.stringify(encryptedVault, null, 2), "utf8");

      const summary = verifyBackupPair({ jsonPath, encryptionSecret: TEST_KEY_HEX });
      expect(summary.ok).toBe(true);
      expect(summary.tableCount).toBe(19);
      expect(summary.protectedCounts).toEqual({
        profilesAuth: 1,
        passwordResetTokens: 1,
        revokedSessions: 2,
      });

      // Wrong key must fail verification
      expect(() =>
        verifyBackupPair({ jsonPath, encryptionSecret: "wrong-encryption-key-2026-00000000" }),
      ).toThrow();

      // Plaintext password_hash leak in snapshot JSON must fail verification
      const leaky = structuredClone(snapshot);
      leaky.tables.profiles[0].password_hash = "leaked";
      fs.writeFileSync(jsonPath, JSON.stringify(leaky, null, 2), "utf8");
      expect(() => verifyBackupPair({ jsonPath, encryptionSecret: TEST_KEY_HEX })).toThrow(/Security violation/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("validates .github/workflows/manual-encrypted-backup.yml enforces manual dispatch, minimal permissions & zero secret leaks", () => {
    const workflowPath = path.resolve(".github/workflows/manual-encrypted-backup.yml");
    const raw = fs.readFileSync(workflowPath, "utf8");
    const parsed = yaml.load(raw) as Record<string, any>;

    expect(parsed.permissions).toEqual({});
    expect(Object.keys(parsed.on)).toEqual(["workflow_dispatch"]);
    expect(parsed.on.push).toBeUndefined();

    const job = parsed.jobs["encrypted-backup"];
    expect(job["runs-on"]).toBe("ubuntu-latest");
    expect(job.permissions).toEqual({ contents: "read" });

    const uploadStep = job.steps.find((s: any) => String(s.uses || "").startsWith("actions/upload-artifact@"));
    expect(uploadStep).toBeDefined();
    expect(uploadStep.with["retention-days"]).toBe(7);
    expect(uploadStep.with["if-no-files-found"]).toBe("error");
    expect(raw).not.toMatch(/printenv|echo\s+["']?\$\{\{\s*secrets\./i);

    // Ensure CLI entrypoints use cross-platform pathToFileURL (fixes POSIX 4-slash bug on ubuntu-latest)
    for (const rel of [
      "scripts/backup-supabase.mjs",
      "scripts/restore-supabase.mjs",
      "scripts/verify-backup.mjs",
    ]) {
      const src = fs.readFileSync(path.resolve(rel), "utf8");
      expect(src).toContain("pathToFileURL(path.resolve(process.argv[1])).href");
      expect(src).not.toContain("file:///${process.argv[1]");
    }
  });
});
