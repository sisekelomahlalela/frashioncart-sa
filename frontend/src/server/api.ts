import {
  getEmailProvidersDiagnostic,
  sendEmail,
  verifyResendWebhookSignature,
  type EmailProviderName,
} from "@backend/email/service";
import { type PayFastPayload } from "@backend/payments/payfast";
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractBearerOrCookieToken,
  isAdminRole,
  isSigningSecretConfigured,
  isStrictAuthRequired,
  resolveRequestSession,
  revokeSessionFromRequest,
  verifySupabaseAccessToken,
  type SessionClaims,
} from "@backend/auth/session";
import {
  checkDatabaseHealth,
  DatabaseUnavailableError,
  isServerDatabaseConfigured,
  isStrictPersistentDbRequired,
} from "@backend/db/supabase-repository";
import { checkRateLimit, getClientIp } from "@backend/security/rate-limit";
import {
  marketplaceEngine,
  type ModerationStatus,
  type OrderStatus,
  type PaymentMethod,
} from "./marketplace-engine";

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}

async function readJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

async function requireAuthSession(request: Request): Promise<SessionClaims | Response> {
  const session = await resolveRequestSession(request);
  if (!session) {
    return jsonResponse({ ok: false, error: "Authentication required." }, 401);
  }
  return session;
}

async function requireAdminSession(request: Request): Promise<SessionClaims | Response> {
  const session = await resolveRequestSession(request);
  if (!session) {
    return jsonResponse({ ok: false, error: "Administrator authentication required." }, 401);
  }
  if (!isAdminRole(session.role)) {
    return jsonResponse(
      { ok: false, error: "Forbidden: Administrator privileges required." },
      403,
    );
  }
  return session;
}

function enforceRateLimit(request: Request, scope: string, limit: number, windowMs: number) {
  const ip = getClientIp(request);
  const res = checkRateLimit(`${scope}:${ip}`, limit, windowMs);
  if (!res.allowed) {
    return jsonResponse(
      { ok: false, error: "Too many requests. Please try again later." },
      429,
      { "Retry-After": String(res.retryAfterSeconds) },
    );
  }
  return null;
}

/**
 * Server API route dispatcher for FrashionCart backend endpoints.
 * Enforces RBAC, rate limiting, authoritative pricing, atomic inventory locking,
 * payment verification, and private communication isolation.
 */
export async function handleServerApiRequest(
  request: Request,
  url: URL,
): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/")) {
    return null;
  }

  // Diagnostic health endpoints run directly so operators can inspect missing config/DB outage
  if (url.pathname === "/api/health/db" && request.method.toUpperCase() === "GET") {
    const db = await checkDatabaseHealth();
    return jsonResponse(
      {
        ok: db.connected,
        strictMode: isStrictPersistentDbRequired(),
        configured: db.configured,
        connected: db.connected,
        error: db.error,
        timestamp: new Date().toISOString(),
      },
      db.configured && db.connected ? 200 : 503,
    );
  }

  if (url.pathname === "/api/health/env" && request.method.toUpperCase() === "GET") {
    const session = await resolveRequestSession(request).catch(() => null);
    // In production require admin auth to inspect full env completeness checklist (never prints secret values)
    if (isStrictPersistentDbRequired() && (!session || !isAdminRole(session.role))) {
      return jsonResponse({ ok: false, error: "Administrator authentication required." }, 401);
    }
    const envFlags = {
      SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
      VITE_SUPABASE_URL: Boolean(process.env.VITE_SUPABASE_URL),
      VITE_SUPABASE_ANON_KEY: Boolean(process.env.VITE_SUPABASE_ANON_KEY),
      SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      AUTH_SESSION_SECRET: Boolean(process.env.AUTH_SESSION_SECRET || process.env.SESSION_SECRET),
      ADMIN_ROOT_PASSWORD: Boolean(process.env.ADMIN_ROOT_PASSWORD),
      ADMIN_FINANCE_PASSWORD: Boolean(process.env.ADMIN_FINANCE_PASSWORD),
      PAYFAST_SANDBOX: Boolean(process.env.PAYFAST_SANDBOX),
      PAYFAST_MERCHANT_ID: Boolean(process.env.PAYFAST_MERCHANT_ID),
      PAYFAST_MERCHANT_KEY: Boolean(process.env.PAYFAST_MERCHANT_KEY),
      PAYFAST_PASSPHRASE: Boolean(process.env.PAYFAST_PASSPHRASE),
      YOCO_SECRET_KEY: Boolean(process.env.YOCO_SECRET_KEY),
      YOCO_WEBHOOK_SECRET: Boolean(process.env.YOCO_WEBHOOK_SECRET),
      GOOGLE_WORKSPACE_APP_PASSWORD: Boolean(
        process.env.GOOGLE_WORKSPACE_APP_PASSWORD || process.env.GOOGLE_WORKSPACE_SMTP_PASSWORD,
      ),
      RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY),
      HOSTINGER_EMAIL_PASSWORD: Boolean(
        process.env.HOSTINGER_EMAIL_PASSWORD || process.env.SMTP_PASSWORD || process.env.SMTP_PASS,
      ),
      RESEND_WEBHOOK_SECRET: Boolean(
        process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET,
      ),
    };
    const missing = Object.entries(envFlags)
      .filter(([, present]) => !present)
      .map(([name]) => name);
    return jsonResponse({
      ok: missing.length === 0,
      strictMode: isStrictPersistentDbRequired(),
      signingSecretConfigured: isSigningSecretConfigured(),
      configuredCount: Object.keys(envFlags).length - missing.length,
      totalRequired: Object.keys(envFlags).length,
      checklist: envFlags,
      missing,
      timestamp: new Date().toISOString(),
    });
  }

  try {
    if (isStrictAuthRequired() && !isSigningSecretConfigured()) {
      return jsonResponse(
        {
          ok: false,
          code: "AUTH_SECRET_MISSING",
          error: "Server authentication signing secret is not configured in production.",
        },
        503,
      );
    }
    await marketplaceEngine.ensureHydrated(isServerDatabaseConfigured());
    const response = await routeServerApiRequest(request, url);
    await marketplaceEngine.flushPersistence();
    return response;
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) {
      console.error(`[FAIL-CLOSED DB] ${request.method} ${url.pathname}: ${err.message}`);
      return jsonResponse(
        {
          ok: false,
          code: err.code,
          error: err.message,
          dbConfigured: isServerDatabaseConfigured(),
        },
        503,
      );
    }
    console.error(`[API ERROR] ${request.method} ${url.pathname}:`, err);
    return jsonResponse(
      { ok: false, error: "Internal server error." },
      500,
    );
  }
}

async function routeServerApiRequest(
  request: Request,
  url: URL,
): Promise<Response | null> {
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  // ── 1. AUTHENTICATION & ACCOUNT ROUTES ──────────────────────────────────────

  if (pathname === "/api/auth/register" && method === "POST") {
    const throttled = enforceRateLimit(request, "auth:register", 20, 60_000);
    if (throttled) return throttled;

    const body = await readJsonBody<{
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      isSeller?: boolean;
      brandName?: string;
    }>(request);
    if (!body?.email || !body?.password || !body?.firstName || !body?.lastName) {
      return jsonResponse({ ok: false, error: "Missing required registration fields." }, 400);
    }
    const result = marketplaceEngine.registerUser(body);
    if (!result.ok) {
      return jsonResponse({ ok: false, error: result.error }, result.status);
    }
    return jsonResponse(
      {
        ok: true,
        user: result.user,
        token: result.token,
        ...(result.devVerificationCode ? { devVerificationCode: result.devVerificationCode } : {}),
      },
      201,
      { "Set-Cookie": buildSessionCookieHeader(result.token, url.protocol === "https:") },
    );
  }

  if (pathname === "/api/auth/verify-email" && method === "POST") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const body = await readJsonBody<{ code: string }>(request);
    if (!body?.code) {
      return jsonResponse({ ok: false, error: "Verification code is required." }, 400);
    }
    const res = await marketplaceEngine.verifyUserEmail(session, body.code);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/auth/login" && method === "POST") {
    const throttled = enforceRateLimit(request, "auth:login", 30, 60_000);
    if (throttled) return throttled;

    const body = await readJsonBody<{ email: string; password: string }>(request);
    if (!body?.email || !body?.password) {
      return jsonResponse({ ok: false, error: "Email and password are required." }, 400);
    }
    const result = marketplaceEngine.loginUser(body.email, body.password, false);
    if (!result.ok) {
      return jsonResponse({ ok: false, error: result.error }, result.status);
    }
    return jsonResponse(
      { ok: true, user: result.user, token: result.token },
      200,
      { "Set-Cookie": buildSessionCookieHeader(result.token, url.protocol === "https:") },
    );
  }

  if (pathname === "/api/auth/oauth" && method === "POST") {
    const throttled = enforceRateLimit(request, "auth:oauth", 30, 60_000);
    if (throttled) return throttled;

    if (isStrictAuthRequired() && !isSigningSecretConfigured()) {
      return jsonResponse(
        {
          ok: false,
          code: "AUTH_SECRET_MISSING",
          error: "Production session signing secret is not configured.",
        },
        503,
      );
    }

    const body = await readJsonBody<{
      accessToken?: string;
      sellerIntent?: boolean;
      brandName?: string;
    }>(request);
    const accessToken = (body?.accessToken || extractBearerOrCookieToken(request) || "").trim();
    if (!accessToken) {
      return jsonResponse({ ok: false, error: "OAuth access token is required." }, 400);
    }

    const verified = await verifySupabaseAccessToken(accessToken);
    if (!verified) {
      return jsonResponse({ ok: false, error: "Invalid or expired OAuth access token." }, 401);
    }

    const result = await marketplaceEngine.exchangeOAuthSession(verified, {
      sellerIntent: Boolean(body?.sellerIntent),
      brandName: typeof body?.brandName === "string" ? body.brandName : undefined,
    });
    if (!result.ok) {
      return jsonResponse({ ok: false, error: result.error }, result.status);
    }
    return jsonResponse(
      { ok: true, user: result.user, token: result.token },
      200,
      { "Set-Cookie": buildSessionCookieHeader(result.token, url.protocol === "https:") },
    );
  }

  if (pathname === "/api/auth/admin/login" && method === "POST") {
    const throttled = enforceRateLimit(request, "auth:admin_login", 15, 60_000);
    if (throttled) return throttled;

    const body = await readJsonBody<{ email: string; password: string }>(request);
    if (!body?.email || !body?.password) {
      return jsonResponse({ ok: false, error: "Administrator email and password required." }, 400);
    }
    const result = marketplaceEngine.loginUser(body.email, body.password, true);
    if (!result.ok) {
      return jsonResponse({ ok: false, error: result.error }, result.status);
    }
    return jsonResponse(
      { ok: true, user: result.user, token: result.token },
      200,
      { "Set-Cookie": buildSessionCookieHeader(result.token, url.protocol === "https:") },
    );
  }

  if (pathname === "/api/auth/logout" && method === "POST") {
    await revokeSessionFromRequest(request);
    return jsonResponse({ ok: true }, 200, { "Set-Cookie": buildClearSessionCookieHeader() });
  }

  if (pathname === "/api/auth/session" && method === "GET") {
    const session = await resolveRequestSession(request);
    if (!session) return jsonResponse({ ok: false, authenticated: false, user: null }, 200);
    const stored = marketplaceEngine.users.get(session.sub);
    return jsonResponse({
      ok: true,
      authenticated: true,
      user: stored ? marketplaceEngine.sanitizeUser(stored) : session,
    });
  }

  if (pathname === "/api/auth/password-reset" && method === "POST") {
    const throttled = enforceRateLimit(request, "auth:reset", 10, 60_000);
    if (throttled) return throttled;
    const body = await readJsonBody<{ email?: string; token?: string; newPassword?: string }>(request);
    if (body?.token && body?.newPassword) {
      const res = await marketplaceEngine.confirmPasswordReset(body.token, body.newPassword);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    if (!body?.email) {
      return jsonResponse({ ok: false, error: "Email is required." }, 400);
    }
    return jsonResponse(marketplaceEngine.requestPasswordReset(body.email), 200);
  }

  if (pathname === "/api/seller-applications") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    if (method === "GET") {
      return jsonResponse({
        ok: true,
        applications: marketplaceEngine.getSellerApplicationsForSession(session),
      });
    }
    if (method === "POST") {
      const body = await readJsonBody<{
        id?: string;
        applicationNumber?: string;
        sellerType?: string;
        country?: string;
        status?: "draft" | "submitted";
        personalDetails: Record<string, unknown>;
        businessDetails: Record<string, unknown>;
        storeDetails: Record<string, unknown>;
      }>(request);
      if (!body) return jsonResponse({ ok: false, error: "Application payload required." }, 400);
      const res = marketplaceEngine.submitSellerApplication(session, body);
      return jsonResponse(res, 201);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/brands" && method === "GET") {
    return jsonResponse({ ok: true, brands: marketplaceEngine.listPublicBrands() });
  }

  const brandSlugMatch = pathname.match(/^\/api\/brands\/([^/]+)$/);
  if (brandSlugMatch && method === "GET") {
    const found = marketplaceEngine.getPublicBrandBySlug(decodeURIComponent(brandSlugMatch[1]));
    if (!found) return jsonResponse({ ok: false, error: "Brand not found." }, 404);
    return jsonResponse({ ok: true, ...found });
  }

  if (pathname === "/api/categories" && method === "GET") {
    return jsonResponse({
      ok: true,
      categories: Array.from(marketplaceEngine.categories.values()),
    });
  }

  if (pathname === "/api/auth/change-password" && method === "POST") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const body = await readJsonBody<{ currentPassword: string; newPassword: string }>(request);
    if (!body?.currentPassword || !body?.newPassword) {
      return jsonResponse({ ok: false, error: "Current and new password are required." }, 400);
    }
    const res = marketplaceEngine.changePassword(session, body.currentPassword, body.newPassword);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/account" && method === "DELETE") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const res = marketplaceEngine.deleteOrAnonymizeAccount(session);
    return jsonResponse(res, res.ok ? 200 : res.status, {
      "Set-Cookie": buildClearSessionCookieHeader(),
    });
  }

  if (pathname === "/api/seller/storefront" && method === "DELETE") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const res = marketplaceEngine.deleteSellerStorefront(session, session.sub);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  // ── 2. PRODUCTS & MODERATION ROUTES ─────────────────────────────────────────

  if (pathname === "/api/products") {
    if (method === "GET") {
      return jsonResponse({ ok: true, products: marketplaceEngine.listPublicProducts() });
    }
    if (method === "POST") {
      const session = await requireAuthSession(request);
      if (session instanceof Response) return session;
      const body = await readJsonBody<Record<string, unknown>>(request);
      if (!body) return jsonResponse({ ok: false, error: "Invalid product payload." }, 400);
      const res = marketplaceEngine.createProduct(session, body as never);
      return jsonResponse(res, res.ok ? 201 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  const productMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (productMatch) {
    const productId = decodeURIComponent(productMatch[1]);
    if (method === "GET") {
      const prod = marketplaceEngine.products.get(productId);
      if (!prod || prod.moderationStatus !== "published") {
        return jsonResponse({ ok: false, error: "Product not found." }, 404);
      }
      return jsonResponse({ ok: true, product: prod });
    }
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    if (method === "PATCH") {
      const body = await readJsonBody<Record<string, unknown>>(request);
      if (!body) return jsonResponse({ ok: false, error: "Invalid update payload." }, 400);
      const res = marketplaceEngine.updateProduct(session, productId, body as never);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    if (method === "DELETE") {
      const res = marketplaceEngine.deleteProduct(session, productId);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  // ── 3. ORDERS & FULFILLMENT ROUTES ──────────────────────────────────────────

  if (pathname === "/api/orders") {
    if (method === "GET") {
      const session = await requireAuthSession(request);
      if (session instanceof Response) return session;
      return jsonResponse({ ok: true, orders: marketplaceEngine.getOrdersForSession(session) });
    }
    if (method === "POST") {
      const throttled = enforceRateLimit(request, "orders:create", 30, 60_000);
      if (throttled) return throttled;
      const session = await resolveRequestSession(request);
      const body = await readJsonBody<{
        customerEmail: string;
        customerName: string;
        items: Array<{ productId: string; quantity: number; size?: string; color?: string }>;
        shippingAddress: {
          fullName: string;
          street: string;
          suburb?: string;
          city: string;
          province: string;
          postalCode: string;
          phone: string;
        };
        paymentMethod: PaymentMethod;
        couponCode?: string;
        notes?: string;
      }>(request);
      if (!body?.items || !body?.customerEmail || !body?.shippingAddress) {
        return jsonResponse({ ok: false, error: "Missing required checkout fields." }, 400);
      }
      const res = await marketplaceEngine.createOrder(session, body);
      return jsonResponse(res, res.ok ? 201 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  const orderStatusMatch = pathname.match(/^\/api\/orders\/([^/]+)\/status$/);
  if (orderStatusMatch && method === "GET") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const orderId = decodeURIComponent(orderStatusMatch[1]);
    const order = marketplaceEngine.orders.get(orderId);
    if (!order) return jsonResponse({ ok: false, error: "Order not found." }, 404);
    const isSellerOwner = order.items.some((item) => item.sellerId === session.sub);
    if (order.customerId !== session.sub && !isSellerOwner && !isAdminRole(session.role)) {
      return jsonResponse({ ok: false, error: "Forbidden." }, 403);
    }
    return jsonResponse({
      ok: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      status: order.status,
      totalAmount: order.totalAmount,
    });
  }

  const orderCancelMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/);
  if (orderCancelMatch && method === "POST") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const orderId = decodeURIComponent(orderCancelMatch[1]);
    const body = await readJsonBody<{ reason?: string }>(request);
    const res = marketplaceEngine.cancelOrder(session, orderId, body?.reason);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const orderItemMatch = pathname.match(/^\/api\/orders\/([^/]+)\/items\/([^/]+)$/);
  if (orderItemMatch && method === "PATCH") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    const [, rawOrderId, rawItemId] = orderItemMatch;
    const body = await readJsonBody<{
      status: OrderStatus;
      carrier?: string;
      trackingNumber?: string;
    }>(request);
    if (!body?.status) {
      return jsonResponse({ ok: false, error: "Target status is required." }, 400);
    }
    const res = marketplaceEngine.updateOrderItemStatus(
      session,
      decodeURIComponent(rawOrderId),
      decodeURIComponent(rawItemId),
      body.status,
      { carrier: body.carrier, trackingNumber: body.trackingNumber },
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  // ── 4. PAYMENT GATEWAYS (PAYFAST & YOCO) ────────────────────────────────────

  if (pathname === "/api/payments/payfast/checkout") {
    if (method === "POST") {
      try {
        const session = await resolveRequestSession(request);
        const body = await readJsonBody<{
          orderId: string;
          returnUrl?: string;
          cancelUrl?: string;
        }>(request);

        if (!body?.orderId) {
          return jsonResponse({ ok: false, error: "orderId is required." }, 400);
        }

        const res = await marketplaceEngine.initiatePayFastCheckout(session, body.orderId, {
          returnUrl: body.returnUrl,
          cancelUrl: body.cancelUrl,
        });
        if (!res.ok) {
          return jsonResponse({ error: res.error }, res.status);
        }
        return jsonResponse(res.data, 200);
      } catch (err) {
        return jsonResponse(
          {
            error: "Failed to generate PayFast checkout payload",
            message: err instanceof Error ? err.message : "Error",
          },
          400,
        );
      }
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/webhooks/payfast") {
    if (method === "GET") {
      return jsonResponse({
        status: "active",
        service: "FrashionCart PayFast ITN Listener",
        merchant: "FrashionCart S.A.",
        gateway: "PayFast (South Africa)",
        timestamp: new Date().toISOString(),
      });
    }

    if (method === "POST") {
      try {
        const rawBody = await request.text();
        const params = new URLSearchParams(rawBody);
        const payload: PayFastPayload = {};
        for (const [key, value] of params.entries()) {
          payload[key] = value;
        }

        const isDeployedVercel = Boolean(process.env.VERCEL_ENV);
        const passphrase = process.env.PAYFAST_PASSPHRASE || "";
        if (
          isDeployedVercel &&
          (!passphrase || !process.env.PAYFAST_MERCHANT_ID || !process.env.PAYFAST_MERCHANT_KEY)
        ) {
          return jsonResponse(
            { error: "PayFast webhook credentials are not configured for this environment." },
            503,
          );
        }

        const isSandbox =
          process.env.VERCEL_ENV === "production"
            ? process.env.PAYFAST_SANDBOX === "true"
            : process.env.PAYFAST_SANDBOX !== "false";

        const processed = await marketplaceEngine.processPayFastWebhook(payload, {
          passphrase: passphrase || undefined,
          isSandbox,
          skipHostValidation: isSandbox,
        });

        if (!processed.ok) {
          console.warn(`[PayFast ITN Rejected] ${processed.error}`);
          return jsonResponse({ error: processed.error }, processed.status);
        }

        console.info(
          `[PayFast ITN Verified] Order: ${processed.result.orderId} (${processed.result.orderNumber}) | Status: ${processed.result.paymentStatus} | Dedup: ${processed.deduplicated}`,
        );

        return jsonResponse({
          received: true,
          deduplicated: processed.deduplicated,
          orderId: processed.result.orderId,
          orderNumber: processed.result.orderNumber,
          paymentStatus: processed.result.paymentStatus,
          orderPaymentStatus: processed.order.paymentStatus,
          orderStatus: processed.order.status,
          amountGross: processed.result.amountGross,
          processedAt: new Date().toISOString(),
        });
      } catch (err) {
        return jsonResponse(
          {
            error: "Malformed ITN payload",
            message: err instanceof Error ? err.message : "Error",
          },
          400,
        );
      }
    }

    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/payments/yoco/checkout" && method === "POST") {
    const session = await resolveRequestSession(request);
    const body = await readJsonBody<{
      orderId: string;
      successUrl?: string;
      cancelUrl?: string;
      failureUrl?: string;
    }>(request);
    if (!body?.orderId) {
      return jsonResponse({ ok: false, error: "orderId is required." }, 400);
    }
    const res = await marketplaceEngine.initiateYocoCheckout(session, body.orderId, {
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
      failureUrl: body.failureUrl,
    });
    if (!res.ok) {
      return jsonResponse({ ok: false, error: res.error }, res.status);
    }
    return jsonResponse({ ok: true, ...res.data }, 200);
  }

  if (pathname === "/api/webhooks/yoco" && method === "POST") {
    try {
      const rawBody = await request.text();
      const sig = request.headers.get("webhook-signature") || request.headers.get("x-yoco-signature");
      const webhookId = request.headers.get("webhook-id");
      const webhookTimestamp = request.headers.get("webhook-timestamp");
      const secret = process.env.YOCO_WEBHOOK_SECRET || "";
      if (!secret) {
        return jsonResponse({ error: "YOCO_WEBHOOK_SECRET is not configured." }, 503);
      }
      const processed = await marketplaceEngine.processYocoWebhook(rawBody, sig, secret, {
        id: webhookId,
        timestamp: webhookTimestamp,
      });
      if (!processed.ok) {
        return jsonResponse({ error: processed.error }, processed.status);
      }
      return jsonResponse({
        received: true,
        deduplicated: processed.deduplicated,
        orderId: processed.order.id,
        paymentStatus: processed.order.paymentStatus,
        orderStatus: processed.order.status,
      });
    } catch (err) {
      return jsonResponse(
        { error: "Malformed Yoco payload", message: err instanceof Error ? err.message : "Error" },
        400,
      );
    }
  }

  // ── 5. MESSAGING & SUPPORT TICKETS ──────────────────────────────────────────

  if (pathname === "/api/returns") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    if (method === "GET") {
      return jsonResponse({ ok: true, returns: marketplaceEngine.listReturnsForSession(session) });
    }
    if (method === "POST") {
      const body = await readJsonBody<{
        orderId: string;
        itemId: string;
        reason: string;
        notes?: string;
      }>(request);
      if (!body?.orderId || !body?.itemId || !body?.reason) {
        return jsonResponse({ ok: false, error: "orderId, itemId, and reason are required." }, 400);
      }
      const res = marketplaceEngine.createReturnRequest(session, body);
      return jsonResponse(res, res.ok ? 201 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/tickets") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    if (method === "GET") {
      return jsonResponse({ ok: true, tickets: marketplaceEngine.listTicketsForSession(session) });
    }
    if (method === "POST") {
      const body = await readJsonBody<{
        subject: string;
        category?: "order" | "delivery" | "return" | "payment" | "seller_inquiry" | "general";
        orderNumber?: string;
        message: string;
      }>(request);
      if (!body?.message) return jsonResponse({ ok: false, error: "Message is required." }, 400);
      const res = marketplaceEngine.createSupportTicket(session, body);
      return jsonResponse(res, res.ok ? 201 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/messages") {
    const session = await requireAuthSession(request);
    if (session instanceof Response) return session;
    if (method === "GET") {
      return jsonResponse({
        ok: true,
        threads: marketplaceEngine.getDirectThreadsForSession(session),
      });
    }
    if (method === "POST") {
      const body = await readJsonBody<{
        threadId?: string;
        sellerId?: string;
        productId?: string;
        orderNumber?: string;
        text: string;
      }>(request);
      if (!body?.text) return jsonResponse({ ok: false, error: "Message text is required." }, 400);
      const res = marketplaceEngine.sendDirectMessage(session, body);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  // ── 6. ADMIN GOVERNANCE ROUTES (STRICT ADMIN RBAC) ──────────────────────────

  const sellerApproveMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)\/approve$/);
  if (sellerApproveMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ notes?: string }>(request);
    const res = marketplaceEngine.approveSeller(
      adminSession,
      decodeURIComponent(sellerApproveMatch[1]),
      body?.notes,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const sellerSuspendMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)\/suspend$/);
  if (sellerSuspendMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ reason?: string }>(request);
    const res = marketplaceEngine.suspendSeller(
      adminSession,
      decodeURIComponent(sellerSuspendMatch[1]),
      body?.reason || "Suspended by administrator",
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const sellerRejectMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)\/reject$/);
  if (sellerRejectMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ reason?: string }>(request);
    const res = marketplaceEngine.rejectSeller(
      adminSession,
      decodeURIComponent(sellerRejectMatch[1]),
      body?.reason || "Does not meet marketplace requirements",
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const sellerChangesMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)\/request-changes$/);
  if (sellerChangesMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ reason?: string }>(request);
    const res = marketplaceEngine.requestSellerChanges(
      adminSession,
      decodeURIComponent(sellerChangesMatch[1]),
      body?.reason || "Additional compliance documentation required",
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const userSuspendMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/(suspend|reactivate)$/);
  if (userSuspendMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ reason?: string; notes?: string }>(request);
    const isActive = userSuspendMatch[2] === "reactivate";
    const res = marketplaceEngine.setUserActiveStatusAdmin(
      adminSession,
      decodeURIComponent(userSuspendMatch[1]),
      isActive,
      body?.reason || body?.notes,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const userDeleteMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userDeleteMatch && method === "DELETE") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    if (!marketplaceEngine.hasAdminPermission(adminSession, "customers") || adminSession.role !== "super_admin") {
      return jsonResponse({ ok: false, error: "Super Administrator authorization required for account removal." }, 403);
    }
    const res = marketplaceEngine.deleteOrAnonymizeAccount(
      adminSession,
      decodeURIComponent(userDeleteMatch[1]),
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const sellerReactivateMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)\/reactivate$/);
  if (sellerReactivateMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ notes?: string }>(request);
    const res = marketplaceEngine.reactivateSeller(
      adminSession,
      decodeURIComponent(sellerReactivateMatch[1]),
      body?.notes,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const sellerDeleteMatch = pathname.match(/^\/api\/admin\/sellers\/([^/]+)$/);
  if (sellerDeleteMatch && method === "DELETE") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const res = marketplaceEngine.deleteSellerStorefront(
      adminSession,
      decodeURIComponent(sellerDeleteMatch[1]),
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const adminProductMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
  if (adminProductMatch) {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    if (!marketplaceEngine.hasAdminPermission(adminSession, "products")) {
      return jsonResponse({ ok: false, error: "Product governance permission required." }, 403);
    }
    const productId = decodeURIComponent(adminProductMatch[1]);
    if (method === "PATCH") {
      const body = await readJsonBody<Record<string, unknown>>(request);
      if (!body) return jsonResponse({ ok: false, error: "Invalid product patch." }, 400);
      const res = marketplaceEngine.updateProduct(adminSession, productId, body as never);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    if (method === "DELETE") {
      const res = marketplaceEngine.deleteProduct(adminSession, productId);
      return jsonResponse(res, res.ok ? 200 : res.status);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  const productModMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)\/moderation$/);
  if (productModMatch && method === "PATCH") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ status: ModerationStatus; reason?: string }>(request);
    if (!body?.status) return jsonResponse({ ok: false, error: "Moderation status required." }, 400);
    const res = marketplaceEngine.moderateProduct(
      adminSession,
      decodeURIComponent(productModMatch[1]),
      body.status,
      body.reason,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/audit-logs" && method === "GET") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    return jsonResponse({ ok: true, auditLogs: marketplaceEngine.auditLogs });
  }

  if (pathname === "/api/admin/overview" && method === "GET") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const res = marketplaceEngine.getAdminOverview(adminSession);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/refunds" && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{
      orderId: string;
      itemId?: string;
      returnId?: string;
      reason?: string;
      restock?: boolean;
    }>(request);
    if (!body?.orderId) {
      return jsonResponse({ ok: false, error: "orderId is required." }, 400);
    }
    const res = marketplaceEngine.processRefund(adminSession, body);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/payouts" && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{
      sellerId: string;
      brandName: string;
      amount: number;
      ordersCount?: number;
      paymentMethod?: "eft" | "bank_transfer" | "payfast_payout";
      referenceNumber?: string;
      bankName?: string;
      accountNumberMasked?: string;
      notes?: string;
    }>(request);
    if (!body?.sellerId || !body?.brandName) {
      return jsonResponse({ ok: false, error: "sellerId and brandName are required." }, 400);
    }
    const res = marketplaceEngine.processPayout(adminSession, body);
    return jsonResponse(res, res.ok ? 201 : res.status);
  }

  const adminCodMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/cod-collected$/);
  if (adminCodMatch && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ receiptNumber?: string }>(request);
    const res = marketplaceEngine.markCodCollectedAdmin(
      adminSession,
      decodeURIComponent(adminCodMatch[1]),
      body?.receiptNumber,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const adminReturnMatch = pathname.match(/^\/api\/admin\/returns\/([^/]+)$/);
  if (adminReturnMatch && method === "PATCH") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ status: "approved" | "rejected"; notes?: string }>(request);
    if (!body?.status) return jsonResponse({ ok: false, error: "Return moderation status required." }, 400);
    const res = marketplaceEngine.moderateReturnAdmin(
      adminSession,
      decodeURIComponent(adminReturnMatch[1]),
      body.status,
      body.notes,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/categories" && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{
      name: string;
      slug?: string;
      gender: "Women" | "Men" | "Unisex" | "Accessories" | "Kids";
      description?: string;
    }>(request);
    if (!body?.name) return jsonResponse({ ok: false, error: "Category name required." }, 400);
    const res = marketplaceEngine.createCategoryAdmin(adminSession, body);
    return jsonResponse(res, res.ok ? 201 : res.status);
  }

  const adminCatDeleteMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
  if (adminCatDeleteMatch && method === "DELETE") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const res = marketplaceEngine.deleteCategoryAdmin(
      adminSession,
      decodeURIComponent(adminCatDeleteMatch[1]),
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/staff" && method === "POST") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{
      id?: string;
      fullName: string;
      email: string;
      role: string;
      department: string;
      status?: "active" | "suspended";
      permissions: string[];
    }>(request);
    if (!body?.email || !body?.fullName) {
      return jsonResponse({ ok: false, error: "Staff name and email required." }, 400);
    }
    const res = marketplaceEngine.upsertStaffMemberAdmin(adminSession, body);
    return jsonResponse(res, res.ok ? 201 : res.status);
  }

  const adminTicketMatch = pathname.match(/^\/api\/admin\/tickets\/([^/]+)$/);
  if (adminTicketMatch && method === "PATCH") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{
      status?: "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
      replyText?: string;
      isInternal?: boolean;
      assignedTo?: string;
    }>(request);
    if (!body) return jsonResponse({ ok: false, error: "Invalid ticket patch payload." }, 400);
    const res = marketplaceEngine.updateTicketAdmin(
      adminSession,
      decodeURIComponent(adminTicketMatch[1]),
      body,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  const adminReviewMatch = pathname.match(/^\/api\/admin\/reviews\/([^/]+)$/);
  if (adminReviewMatch && method === "PATCH") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<{ status: "published" | "rejected"; reason?: string }>(request);
    if (!body?.status) return jsonResponse({ ok: false, error: "Review status required." }, 400);
    const res = marketplaceEngine.moderateReviewAdmin(
      adminSession,
      decodeURIComponent(adminReviewMatch[1]),
      body.status,
      body.reason,
    );
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  if (pathname === "/api/admin/settings" && method === "PATCH") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) return jsonResponse({ ok: false, error: "Settings object required." }, 400);
    const res = marketplaceEngine.updateMarketplaceSettings(adminSession, body);
    return jsonResponse(res, res.ok ? 200 : res.status);
  }

  // ── 7. RESEND WEBHOOKS ──────────────────────────────────────────────────────

  if (pathname === "/api/webhooks/resend") {
    if (method === "GET") {
      const secret = process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET || "";
      return jsonResponse({
        status: "active",
        service: "FrashionCart Resend Webhook Listener",
        domain: "frashioncart.com",
        signatureScheme: "svix",
        webhookConfigured: Boolean(secret),
        timestamp: new Date().toISOString(),
      });
    }

    if (method === "POST") {
      try {
        const rawBody = await request.text();
        const svixId = request.headers.get("svix-id");
        const svixTimestamp = request.headers.get("svix-timestamp");
        const svixSignature = request.headers.get("svix-signature");

        const webhookSecret =
          process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET || "";

        if (webhookSecret) {
          const verification = verifyResendWebhookSignature(
            rawBody,
            { id: svixId, timestamp: svixTimestamp, signature: svixSignature },
            webhookSecret,
          );

          if (!verification.valid) {
            return jsonResponse(
              { error: "Invalid webhook signature", details: verification.error },
              401,
            );
          }
        }

        const payload = JSON.parse(rawBody) as {
          type?: string;
          created_at?: string;
          data?: { email_id?: string };
        };

        const eventType = payload.type || "email.unknown";
        const emailId = payload.data?.email_id || svixId || "unknown";

        console.info(
          `[Resend Webhook Verified] Event: ${eventType} | Email ID: ${emailId} | Timestamp: ${payload.created_at || new Date().toISOString()}`,
        );

        return jsonResponse({
          received: true,
          event: eventType,
          emailId,
          processedAt: new Date().toISOString(),
        });
      } catch (err) {
        return jsonResponse(
          { error: "Malformed webhook payload", message: err instanceof Error ? err.message : "Error" },
          400,
        );
      }
    }

    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  // ── 8. PROTECTED ADMIN EMAIL CENTRE ENDPOINTS ───────────────────────────────

  if (pathname === "/api/admin/email/logs" && method === "GET") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    if (!marketplaceEngine.hasAdminPermission(adminSession, "emails")) {
      return jsonResponse({ ok: false, error: "Email governance permission required." }, 403);
    }
    return jsonResponse({ ok: true, emails: marketplaceEngine.emailLogs });
  }

  if (pathname === "/api/admin/email/diagnostic") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    if (!marketplaceEngine.hasAdminPermission(adminSession, "emails")) {
      return jsonResponse({ ok: false, error: "Email governance permission required." }, 403);
    }

    if (method === "GET" || method === "POST") {
      let requestedProvider: EmailProviderName | undefined;
      const queryProvider = url.searchParams.get("provider");
      if (
        queryProvider === "GoogleWorkspace" ||
        queryProvider === "Hostinger" ||
        queryProvider === "Resend"
      ) {
        requestedProvider = queryProvider;
      } else if (method === "POST") {
        const body = await readJsonBody<{ provider?: string }>(request);
        if (
          body?.provider === "GoogleWorkspace" ||
          body?.provider === "Hostinger" ||
          body?.provider === "Resend"
        ) {
          requestedProvider = body.provider;
        }
      }

      const diag = await getEmailProvidersDiagnostic(requestedProvider);
      return jsonResponse(diag, diag.ok ? 200 : 503);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (pathname === "/api/admin/email/send") {
    const adminSession = await requireAdminSession(request);
    if (adminSession instanceof Response) return adminSession;
    if (!marketplaceEngine.hasAdminPermission(adminSession, "emails")) {
      return jsonResponse({ ok: false, error: "Email governance permission required." }, 403);
    }

    const throttled = enforceRateLimit(request, "admin:email_send", 60, 60_000);
    if (throttled) return throttled;

    if (method === "POST") {
      const body = await readJsonBody<{
        provider?: EmailProviderName;
        to: string;
        toName?: string;
        subject: string;
        html: string;
        text?: string;
        replyTo?: string;
        isTest?: boolean;
        templateId?: string;
        idempotencyKey?: string;
      }>(request);

      if (!body?.to || !body?.subject || !body?.html) {
        return jsonResponse(
          {
            ok: false,
            error: "Missing required fields: to, subject, and html are required.",
            status: "failed",
          },
          400,
        );
      }

      const provider =
        body.provider === "GoogleWorkspace" ||
        body.provider === "Hostinger" ||
        body.provider === "Resend"
          ? body.provider
          : undefined;

      const result = await sendEmail({
        provider,
        to: body.to,
        toName: body.toName,
        subject: body.subject,
        html: body.html,
        text: body.text,
        replyTo: body.replyTo,
        isTest: body.isTest,
        templateId: body.templateId,
        idempotencyKey: body.idempotencyKey,
      });

      const nowIso = new Date().toISOString();
      marketplaceEngine.recordAdminEmailLog({
        id: `em_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        provider: result.provider,
        providerMessageId: result.ok ? result.providerMessageId : undefined,
        to: body.to.trim().toLowerCase(),
        toName: body.toName,
        from: result.from,
        replyTo: result.replyTo,
        subject: body.subject.trim(),
        html: body.html,
        templateId: body.templateId,
        category: "custom",
        status: result.ok ? result.status : "failed",
        failureReason: result.ok ? undefined : result.error,
        idempotencyKey: body.idempotencyKey,
        isTest: Boolean(body.isTest),
        events: [
          {
            id: `ev_${Date.now().toString(36)}`,
            type: result.ok ? "email.sent" : "email.failed",
            timestamp: nowIso,
            details: result.ok ? `Accepted (${result.providerMessageId})` : result.error,
            providerEventId: result.ok ? result.providerMessageId : undefined,
          },
        ],
        createdAt: nowIso,
      });

      return jsonResponse(result, result.ok ? 200 : 400);
    }
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  // Not an API route handled by this dispatcher
  return null;
}
