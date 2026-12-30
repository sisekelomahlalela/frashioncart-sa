import crypto from "node:crypto";

export const BACKUP_VAULT_FORMAT = "frashioncart-auth-vault-v1";
export const BACKUP_VAULT_ALGORITHM = "aes-256-gcm";
export const BACKUP_VAULT_AAD = "frashioncart-backup-v1";

/**
 * Validates and derives a 256-bit AES key from BACKUP_ENCRYPTION_KEY without persisting key material.
 */
function deriveKeyMaterial(secret, salt) {
  const normalized = typeof secret === "string" ? secret.trim() : "";
  if (normalized.length < 16) {
    throw new Error(
      "BACKUP_ENCRYPTION_KEY must be set to at least 16 characters (64-char hex 256-bit key or strong passphrase).",
    );
  }

  if (/^[0-9a-fA-F]{64}$/.test(normalized)) {
    const rawKey = Buffer.from(normalized, "hex");
    const derived = Buffer.from(
      crypto.hkdfSync("sha256", rawKey, salt, Buffer.from(BACKUP_VAULT_AAD, "utf8"), 32),
    );
    return { key: derived, kdf: "hkdf-sha256" };
  }

  const derived = crypto.scryptSync(normalized, salt, 32, { N: 16384, r: 8, p: 1 });
  return { key: derived, kdf: "scrypt" };
}

/**
 * Encrypts sensitive authentication records using authenticated AES-256-GCM.
 */
export function encryptSensitiveVault(vaultPayload, encryptionSecret) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const { key, kdf } = deriveKeyMaterial(encryptionSecret, salt);

  const plaintextJson = JSON.stringify(vaultPayload);
  const manifestSha256 = crypto.createHash("sha256").update(plaintextJson, "utf8").digest("hex");

  const cipher = crypto.createCipheriv(BACKUP_VAULT_ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(BACKUP_VAULT_AAD, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintextJson, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    format: BACKUP_VAULT_FORMAT,
    algorithm: BACKUP_VAULT_ALGORITHM,
    kdf,
    aad: BACKUP_VAULT_AAD,
    salt: salt.toString("hex"),
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    manifestSha256,
    ciphertext: encrypted.toString("base64"),
  };
}

/**
 * Decrypts and authenticates a BACKUP_VAULT_FORMAT envelope, failing closed on wrong key or tampering.
 */
export function decryptSensitiveVault(envelope, encryptionSecret) {
  if (!envelope || typeof envelope !== "object") {
    throw new Error("Invalid encrypted backup vault envelope.");
  }
  if (envelope.format !== BACKUP_VAULT_FORMAT) {
    throw new Error(`Unsupported backup vault format: ${String(envelope.format)}`);
  }
  if (envelope.algorithm !== BACKUP_VAULT_ALGORITHM) {
    throw new Error(`Unsupported encryption algorithm: ${String(envelope.algorithm)}`);
  }

  const normalized = typeof encryptionSecret === "string" ? encryptionSecret.trim() : "";
  if (normalized.length < 16) {
    throw new Error("BACKUP_ENCRYPTION_KEY is required to decrypt the backup vault.");
  }

  const salt = Buffer.from(String(envelope.salt || ""), "hex");
  const iv = Buffer.from(String(envelope.iv || ""), "hex");
  const tag = Buffer.from(String(envelope.tag || ""), "hex");
  const aad = String(envelope.aad || BACKUP_VAULT_AAD);
  const ciphertext = Buffer.from(String(envelope.ciphertext || ""), "base64");

  if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) {
    throw new Error("Corrupted backup vault cryptographic header (salt/iv/tag length mismatch).");
  }

  let key;
  if (envelope.kdf === "hkdf-sha256" && /^[0-9a-fA-F]{64}$/.test(normalized)) {
    key = Buffer.from(
      crypto.hkdfSync("sha256", Buffer.from(normalized, "hex"), salt, Buffer.from(aad, "utf8"), 32),
    );
  } else if (envelope.kdf === "scrypt" && !/^[0-9a-fA-F]{64}$/.test(normalized)) {
    key = crypto.scryptSync(normalized, salt, 32, { N: 16384, r: 8, p: 1 });
  } else {
    // Allow passphrase/hex verification deterministically matching stored KDF
    key =
      envelope.kdf === "hkdf-sha256"
        ? Buffer.from(
            crypto.hkdfSync(
              "sha256",
              Buffer.from(normalized.padEnd(64, "0").slice(0, 64), "hex"),
              salt,
              Buffer.from(aad, "utf8"),
              32,
            ),
          )
        : crypto.scryptSync(normalized, salt, 32, { N: 16384, r: 8, p: 1 });
  }

  const decipher = crypto.createDecipheriv(BACKUP_VAULT_ALGORITHM, key, iv);
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const actualHash = crypto.createHash("sha256").update(decrypted, "utf8").digest("hex");
  if (actualHash !== envelope.manifestSha256) {
    throw new Error("Backup vault integrity digest mismatch after decryption.");
  }

  return JSON.parse(decrypted);
}
