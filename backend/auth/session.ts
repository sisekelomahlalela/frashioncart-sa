import crypto from "crypto";
import { dbIsSessionJtiRevoked, dbRevokeSessionJti } from "../db/supabase-repository";

export type SessionRole = "customer" | "seller" | "brand" | "admin" | "super_admin";

export interface SessionClaims {
  sub: string;
  email: string;
  role: SessionRole;
  firstName?: string;
  lastName?: string;
  brandName?: string | null;
  jti?: string;
  exp: number;
}

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");
const SESSION_COOKIE_NAME = "fc_session";
const DEFAULT_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const revokedJtiCache = new Set<string>();

export function isSigningSecretConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SESSION_SECRET ||
      process.env.SESSION_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function isStrictAuthRequired(): boolean {
  if (process.env.ALLOW_MEMORY_STORE === "true") return false;
  return (
    process.env.VERCEL === "1" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.NODE_ENV === "production"
  );
}

function getSigningSecret(): string {
  const configured =
    process.env.AUTH_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured) return configured;
  if (isStrictAuthRequired()) {
    throw new Error(
      "AUTH_SESSION_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is required in production.",
    );
  }
  return EPHEMERAL_SECRET;
}

/**
 * Hashes a password with a per-user random salt using scrypt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time password verification against a stored scrypt hash.
 */
export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

/**
 * Creates a server-signed HMAC-SHA256 bearer/cookie session token.
 */
export function createSessionToken(
  claims: Omit<SessionClaims, "exp" | "jti">,
  ttlSeconds = DEFAULT_TTL_SECONDS,
): string {
  const payload: SessionClaims = {
    ...claims,
    jti: crypto.randomBytes(12).toString("hex"),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

/**
 * Verifies a server-signed session token and checks expiry.
 */
export function verifySessionToken(token: string | null | undefined): SessionClaims | null {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const parsed = JSON.parse(fromBase64Url(encoded)) as SessionClaims;
    if (!parsed.sub || !parsed.email || !parsed.role || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (parsed.jti && revokedJtiCache.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function revokeSessionFromRequest(request: Request): Promise<void> {
  const token = extractBearerOrCookieToken(request);
  if (!token) return;
  const claims = verifySessionToken(token);
  if (claims?.jti) {
    revokedJtiCache.add(claims.jti);
    await dbRevokeSessionJti(claims.jti, claims.exp);
  }
}

export function resetRevokedSessionsForTests(): void {
  revokedJtiCache.clear();
}

export function extractBearerOrCookieToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const [name, ...rest] = part.trim().split("=");
      if (name === SESSION_COOKIE_NAME) {
        return decodeURIComponent(rest.join("="));
      }
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string, secure = false): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${DEFAULT_TTL_SECONDS}`,
  ];
  if (secure) attrs.push("Secure");
  return attrs.join("; ");
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function isAdminRole(role: string | undefined | null): boolean {
  return role === "admin" || role === "super_admin";
}

/**
 * Resolves the authenticated session from a Request.
 * Validates local server HMAC tokens first, or validates Supabase Auth access tokens if configured.
 */
export async function resolveRequestSession(request: Request): Promise<SessionClaims | null> {
  const token = extractBearerOrCookieToken(request);
  if (!token) return null;

  const localClaims = verifySessionToken(token);
  if (localClaims) {
    if (localClaims.jti && (await dbIsSessionJtiRevoked(localClaims.jti))) {
      revokedJtiCache.add(localClaims.jti);
      return null;
    }
    return localClaims;
  }

  // Fallback: verify Supabase Auth JWT when configured
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseKey,
      },
    });
    if (!userResp.ok) return null;
    const sbUser = (await userResp.json()) as {
      id?: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    };
    if (!sbUser.id || !sbUser.email) return null;

    // Fetch authoritative profile role from Supabase public.profiles
    const profileResp = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(sbUser.id)}&select=role,first_name,last_name,brand_name,is_active`,
      {
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          apikey: supabaseKey,
        },
      },
    );
    let role: SessionRole = "customer";
    let firstName: string | undefined;
    let lastName: string | undefined;
    let brandName: string | null = null;
    if (profileResp.ok) {
      const rows = (await profileResp.json()) as Array<{
        role?: string;
        first_name?: string;
        last_name?: string;
        brand_name?: string | null;
        is_active?: boolean;
      }>;
      if (rows[0]) {
        if (rows[0].is_active === false) return null;
        role = (rows[0].role as SessionRole) || "customer";
        firstName = rows[0].first_name;
        lastName = rows[0].last_name;
        brandName = rows[0].brand_name ?? null;
      }
    }

    return {
      sub: sbUser.id,
      email: sbUser.email.toLowerCase(),
      role,
      firstName,
      lastName,
      brandName,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
  } catch {
    return null;
  }
}
