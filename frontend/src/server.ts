import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

async function resolveProfileFromFirebaseToken(request: Request): Promise<{ profileId: string; supabase: any }> {
  const { verifyFirebaseRequest } = await import("../../backend/index");
  const decoded = await verifyFirebaseRequest(request);
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Server database not configured");
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
  
  // Get profile_id from user_identities
  const { data: identity } = await supabase
    .from("user_identities")
    .select("profile_id")
    .eq("firebase_uid", decoded.uid)
    .single();
  if (!identity) throw new Error("User identity not found");
  return { profileId: identity.profile_id, supabase };
}

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 12;

function rateLimitApiResponse(request: Request, path: string, limit: number, windowMs: number): Response | null {
  const address =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "unknown";
  const key = `${address}:${path}`;
  const now = Date.now();
  for (const [bucketKey, bucket] of rateBuckets) {
    if (bucket.resetAt <= now) rateBuckets.delete(bucketKey);
  }
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  current.count += 1;
  if (current.count <= limit) return null;
  return applySecurityHeaders(
    new Response(JSON.stringify({ error: "Too many requests. Please try again later." }), {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": String(Math.ceil((current.resetAt - now) / 1000)),
      },
    }),
  );
}

function jsonResponse(body: unknown, status = 200) {
  return applySecurityHeaders(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json; charset=utf-8" },
    }),
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function isSensitivePath(pathname: string) {
  return /\/(login|signup|register|verify-email|auth|google-auth)(\/|$)/i.test(
    pathname,
  );
}

function rateLimitResponse(request: Request): Response | null {
  const url = new URL(request.url);
  if (!isSensitivePath(url.pathname)) return null;
  const address =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "unknown";
  const key = `${address}:${url.pathname}`;
  const now = Date.now();
  for (const [bucketKey, bucket] of rateBuckets) {
    if (bucket.resetAt <= now) rateBuckets.delete(bucketKey);
  }
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return null;
  }
  current.count += 1;
  if (current.count <= RATE_LIMIT) return null;
  const response = new Response(
    JSON.stringify({ error: "Too many requests. Please try again later." }),
    {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": String(Math.ceil((current.resetAt - now) / 1000)),
      },
    },
  );
  return applySecurityHeaders(response);
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com; worker-src 'self' blob:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://*.supabase.co https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; frame-src 'self' https://frashioncart-bc259.firebaseapp.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);

      if (url.pathname === "/api/feedback" && request.method === "POST") {
        const limited = rateLimitApiResponse(request, url.pathname, 5, 10 * 60_000);
        if (limited) return limited;
        const origin = request.headers.get("Origin");
        if (origin) {
          try {
            if (new URL(origin).origin !== url.origin) {
              return jsonResponse({ error: "Feedback requests must come from this site." }, 403);
            }
          } catch {
            return jsonResponse({ error: "Feedback requests must come from this site." }, 403);
          }
        }
        if (Number(request.headers.get("Content-Length") ?? 0) > 24_000) {
          return jsonResponse({ error: "Feedback message is too long." }, 413);
        }

        let body: unknown;
        try {
          const rawBody = await request.text();
          if (new TextEncoder().encode(rawBody).byteLength > 24_000) {
            return jsonResponse({ error: "Feedback message is too long." }, 413);
          }
          body = JSON.parse(rawBody);
        } catch {
          return jsonResponse({ error: "Invalid feedback submission." }, 400);
        }
        if (!body || typeof body !== "object") {
          return jsonResponse({ error: "Invalid feedback submission." }, 400);
        }
        const input = body as Record<string, unknown>;
        const allowedTypes = ["Complaint", "Suggestion", "Compliment"] as const;
        const type = input.type;
        const name = typeof input.name === "string" ? input.name.trim() : "";
        const email = typeof input.email === "string" ? input.email.trim() : "";
        const message = typeof input.message === "string" ? input.message.trim() : "";
        if (!allowedTypes.includes(type as (typeof allowedTypes)[number])) {
          return jsonResponse({ error: "Choose a valid feedback type." }, 400);
        }
        if (!message || message.length > 5000) {
          return jsonResponse({ error: "Please enter a message of up to 5,000 characters." }, 400);
        }
        if (name.length > 120 || email.length > 254) {
          return jsonResponse({ error: "Name or email is too long." }, 400);
        }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ error: "Enter a valid email address or leave it blank." }, 400);
        }

        try {
          const { sendTransactionalEmail } = await import("../../backend/email/index");
          const safeType = escapeHtml(type as string);
          const safeName = escapeHtml(name || "Not provided");
          const safeEmail = escapeHtml(email || "Not provided");
          const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");
          await sendTransactionalEmail({
            to: "frashioncart@gmail.com",
            subject: `FrashionCart ${type} feedback`,
            text: `Type: ${type}\nName: ${name || "Not provided"}\nEmail: ${email || "Not provided"}\n\n${message}`,
            html: `<h2>${safeType}</h2><p><strong>Name:</strong> ${safeName}</p><p><strong>Email:</strong> ${safeEmail}</p><p><strong>Message:</strong></p><p>${safeMessage}</p>`,
          });
          return jsonResponse({ ok: true });
        } catch (error) {
          console.error("Feedback email delivery failed:", error);
          return jsonResponse({ error: "We could not send your feedback right now. Please try again later." }, 502);
        }
      }

      if (url.pathname === "/api/catalog/search" && request.method === "GET") {
        const limited = rateLimitApiResponse(request, url.pathname, 60, RATE_WINDOW_MS);
        if (limited) return limited;
        const query = (url.searchParams.get("q") ?? "")
          .trim()
          .replace(/[%_,()]/g, " ")
          .slice(0, 120);
        if (query.length < 2) return jsonResponse({ products: [], brands: [] });
        try {
          const databaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
          const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
          if (!databaseUrl || !serviceKey) throw new Error("Catalog database is not configured.");
          const { createClient } = await import("@supabase/supabase-js");
          const supabase = createClient(databaseUrl, serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const [productResult, brandResult] = await Promise.all([
            supabase.rpc("search_public_catalog", { p_query: query, p_limit: 12 }),
            supabase
              .from("brands")
              .select(
                "id,name,description,logo_url,seller_profiles!inner(store_name,store_slug,status,deleted_at)",
              )
              .eq("is_active", true)
              .is("deleted_at", null)
              .eq("seller_profiles.status", "approved")
              .is("seller_profiles.deleted_at", null)
              .ilike("name", `%${query}%`)
              .limit(6),
          ]);
          if (productResult.error) throw productResult.error;
          if (brandResult.error) throw brandResult.error;
          const brands = (brandResult.data ?? []).flatMap((brand) => {
            const seller = Array.isArray(brand.seller_profiles)
              ? brand.seller_profiles[0]
              : brand.seller_profiles;
            return seller?.store_slug
              ? [
                  {
                    id: brand.id,
                    name: brand.name,
                    slug: seller.store_slug,
                    description: brand.description,
                    logo_url: brand.logo_url,
                  },
                ]
              : [];
          });
          return jsonResponse({ products: productResult.data ?? [], brands });
        } catch (error) {
          console.error("Catalog search failed:", error);
          return jsonResponse({ error: "Search is temporarily unavailable. Please try again." }, 503);
        }
      }

      const catalogProductMatch = url.pathname.match(/^\/api\/catalog\/products\/([0-9a-f-]{36})$/i);
      if (catalogProductMatch && request.method === "GET") {
        const limited = rateLimitApiResponse(request, "/api/catalog/products", 60, RATE_WINDOW_MS);
        if (limited) return limited;
        try {
          const databaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
          const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
          if (!databaseUrl || !serviceKey) throw new Error("Catalog database is not configured.");
          const { createClient } = await import("@supabase/supabase-js");
          const supabase = createClient(databaseUrl, serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const { data, error } = await supabase.rpc("search_public_catalog", {
            p_product_id: catalogProductMatch[1],
            p_limit: 1,
          });
          if (error) throw error;
          if (!data?.length) return jsonResponse({ error: "Product not found." }, 404);
          return jsonResponse({ product: data[0] });
        } catch (error) {
          console.error("Catalog product lookup failed:", error);
          return jsonResponse({ error: "Product details are temporarily unavailable." }, 503);
        }
      }

      // Minimal test endpoint for Firebase token verification
      // Isolated from any production /api/me implementations
      if (url.pathname === "/api/test-firebase-auth" && request.method === "GET") {
        try {
          // Dynamic import to avoid loading admin SDK on non-API routes if possible
          // But since this is a server entry, it's fine.
          const { verifyFirebaseRequest } = await import("../../backend/index");
          const identity = await verifyFirebaseRequest(request);

          return new Response(
            JSON.stringify({
              authenticated: true,
              uid: identity.uid,
              email: identity.email,
              emailVerified: identity.email_verified,
            }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            },
          );
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
      }

      if (url.pathname === "/api/auth/exchange" && request.method === "POST") {
        try {
          const body = (await request.json()) as { firebaseToken?: unknown } | null;
          if (
            !body ||
            typeof body.firebaseToken !== "string" ||
            !body.firebaseToken.trim()
          ) {
            return new Response(JSON.stringify({ error: "Missing firebaseToken" }), {
              status: 400,
              headers: { "content-type": "application/json" },
            });
          }

          const { exchangeFirebaseToken } = await import("../../backend/index");
          const result = await exchangeFirebaseToken(body.firebaseToken);

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        } catch (error) {
          const authError = error as { code?: unknown; message?: unknown };
          const code = typeof authError?.code === "string" ? authError.code : "";
          const message =
            typeof authError?.message === "string" ? authError.message : "Authentication failed.";
          const status =
            code.startsWith("auth/") ||
            message === "Google sign-in is required." ||
            message === "Firebase user has no email address"
              ? 401
              : 500;
          if (status === 500) console.error("Firebase identity exchange failed:", error);
          return new Response(
            JSON.stringify({
              error: status === 401 ? message : "Authentication service is unavailable.",
            }),
            {
              status,
              headers: { "content-type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/admin/verify" && request.method === "GET") {
        try {
          const { verifyFirebaseRequest, verifyAdminRoleForFirebaseUid } = await import("../../backend/index");
          const decoded = await verifyFirebaseRequest(request);
          const verification = await verifyAdminRoleForFirebaseUid(decoded.uid);

          if (!verification.authorized) {
            return new Response(
              JSON.stringify({ authorized: false, reason: verification.reason ?? "Access denied." }),
              {
                status: 403,
                headers: { "content-type": "application/json" },
              },
            );
          }

          return new Response(
            JSON.stringify({
              authorized: true,
              uid: decoded.uid,
              email: decoded.email,
              role: verification.role,
              profileId: verification.profileId,
            }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            },
          );
        } catch (err: any) {
          return new Response(JSON.stringify({ authorized: false, error: err.message }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
      }

      if (url.pathname === "/api/profile" && request.method === "PUT") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as { firstName?: string; lastName?: string; phone?: string };
          const fullName = [body.firstName, body.lastName].filter(Boolean).join(" ") || undefined;
          
          const { data, error } = await supabase
            .from("profiles")
            .update({ full_name: fullName, phone: body.phone })
            .eq("id", profileId)
            .select()
            .single();
          if (error) throw error;
          
          const parts = (data.full_name || "").split(" ");
          const firstName = parts[0] || "";
          const lastName = parts.slice(1).join(" ");
          return applySecurityHeaders(new Response(JSON.stringify({ firstName, lastName, phone: data.phone, fullName: data.full_name }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/addresses" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const { data, error } = await supabase
            .from("addresses")
            .insert({
              profile_id: profileId, type: body.type, full_name: body.fullName, phone: body.phone,
              line1: body.line1, line2: body.line2, suburb: body.suburb, city: body.city,
              province: body.province, postal_code: body.postalCode, country: body.country, is_default: body.isDefault
            })
            .select()
            .single();
          if (error) throw error;
          const result = {
            id: data.id, profileId: data.profile_id, type: data.type, fullName: data.full_name, phone: data.phone,
            line1: data.line1, line2: data.line2, suburb: data.suburb, city: data.city,
            province: data.province, postalCode: data.postal_code, country: data.country, isDefault: data.is_default
          };
          return applySecurityHeaders(new Response(JSON.stringify(result), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      const addressMatch = url.pathname.match(/^\/api\/addresses\/([^/]+)$/);
      if (addressMatch) {
        const addressId = addressMatch[1];
        if (request.method === "PUT") {
          try {
            const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
            const body = await request.json() as any;
            const updateData: any = {};
            if (body.type !== undefined) updateData.type = body.type;
            if (body.fullName !== undefined) updateData.full_name = body.fullName;
            if (body.phone !== undefined) updateData.phone = body.phone;
            if (body.line1 !== undefined) updateData.line1 = body.line1;
            if (body.line2 !== undefined) updateData.line2 = body.line2;
            if (body.suburb !== undefined) updateData.suburb = body.suburb;
            if (body.city !== undefined) updateData.city = body.city;
            if (body.province !== undefined) updateData.province = body.province;
            if (body.postalCode !== undefined) updateData.postal_code = body.postalCode;
            if (body.country !== undefined) updateData.country = body.country;
            if (body.isDefault !== undefined) updateData.is_default = body.isDefault;
            
            const { data, error } = await supabase
              .from("addresses")
              .update(updateData)
              .eq("id", addressId)
              .eq("profile_id", profileId)
              .select()
              .single();
            if (error) throw error;
            const result = {
              id: data.id, profileId: data.profile_id, type: data.type, fullName: data.full_name, phone: data.phone,
              line1: data.line1, line2: data.line2, suburb: data.suburb, city: data.city,
              province: data.province, postalCode: data.postal_code, country: data.country, isDefault: data.is_default
            };
            return applySecurityHeaders(new Response(JSON.stringify(result), { status: 200, headers: { "content-type": "application/json" } }));
          } catch (err: any) {
            return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
          }
        }
        
        if (request.method === "DELETE") {
          try {
            const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
            const { error } = await supabase
              .from("addresses")
              .update({ deleted_at: new Date().toISOString() })
              .eq("id", addressId)
              .eq("profile_id", profileId);
            if (error) throw error;
            return applySecurityHeaders(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
          } catch (err: any) {
            return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
          }
        }
      }

      const defaultAddressMatch = url.pathname.match(/^\/api\/addresses\/([^/]+)\/default$/);
      if (defaultAddressMatch && request.method === "PUT") {
        try {
          const addressId = defaultAddressMatch[1];
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          await supabase.from("addresses").update({ is_default: false }).eq("profile_id", profileId);
          const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", addressId).eq("profile_id", profileId);
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }
      
      if (url.pathname === "/api/orders" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const orderNumber = `FC-${Date.now().toString(36).toUpperCase()}`;
          
          // Resolve prices and product info for each item
          let subtotal = 0;
          const resolvedItems: any[] = [];
          for (const item of body.items) {
            const { data: variant } = await supabase
              .from("product_variants")
              .select("price, sku, product_id, products(name, seller_id, seller_profiles(commission_rate))")
              .eq("id", item.variantId)
              .single();
            if (!variant) continue;
            const price = Number(variant.price) || 0;
            const qty = Number(item.quantity) || 1;
            subtotal += price * qty;
            resolvedItems.push({
              productId: variant.product_id || item.productId,
              variantId: item.variantId,
              quantity: qty,
              unitPrice: price,
              lineTotal: price * qty,
              productName: (variant as any).products?.name || "Product",
              sellerId: (variant as any).products?.seller_id || null,
              commissionRate: (variant as any).products?.seller_profiles?.commission_rate || 15,
              variantLabel: variant.sku || null,
            });
          }
          
          const { data: order, error: orderError } = await supabase
            .from("orders")
            .insert({
              customer_id: profileId,
              order_number: orderNumber,
              shipping_address_id: body.shippingAddressId || null,
              notes: body.notes || null,
              subtotal,
              total_amount: subtotal,
              status: "pending",
            })
            .select()
            .single();
          if (orderError) throw orderError;
          
          if (resolvedItems.length > 0) {
            const orderItemRows = resolvedItems.map((ri) => ({
              order_id: order.id,
              seller_id: ri.sellerId,
              product_id: ri.productId,
              variant_id: ri.variantId,
              product_name_snapshot: ri.productName,
              variant_label_snapshot: ri.variantLabel,
              unit_price: ri.unitPrice,
              quantity: ri.quantity,
              line_total: ri.lineTotal,
              commission_rate_snapshot: ri.commissionRate,
              commission_amount: ri.lineTotal * (ri.commissionRate / 100),
              seller_earning: ri.lineTotal * (1 - ri.commissionRate / 100),
            }));
            await supabase.from("order_items").insert(orderItemRows);
          }
          
          return applySecurityHeaders(new Response(JSON.stringify(order), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }
      
      if (url.pathname === "/api/orders" && request.method === "GET") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const { data, error } = await supabase
            .from("orders")
            .select("*, order_items(*)")
            .eq("customer_id", profileId)
            .is("deleted_at", null)
            .order("created_at", { ascending: false });
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify(data ?? []), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }
      
      const orderMatch = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
      if (orderMatch && request.method === "GET") {
        try {
          const orderId = orderMatch[1];
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const { data, error } = await supabase
            .from("orders")
            .select("*, order_items(*)")
            .eq("id", orderId)
            .eq("customer_id", profileId)
            .single();
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      // ─── Seller onboarding API routes ─────────────────────────────────────────
      // All seller routes use service-role Supabase so auth.uid() concerns are irrelevant.
      // We resolve the profile from the Firebase token and pass profile_id explicitly.

      if (url.pathname === "/api/seller/requirements" && request.method === "GET") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          void profileId; // confirms auth; not needed for public requirements data
          const sellerType = url.searchParams.get("sellerType") ?? "individual";
          const country = url.searchParams.get("country") ?? "ZA";
          const [fields, documents, agreements] = await Promise.all([
            supabase.from("seller_onboarding_field_requirements").select("*").eq("is_active", true),
            supabase.from("seller_document_requirements").select("*").eq("is_active", true),
            supabase.from("seller_agreement_versions").select("*").eq("is_active", true),
          ]);
          if (fields.error) throw fields.error;
          if (documents.error) throw documents.error;
          if (agreements.error) throw agreements.error;
          const matches = (rows: any[]) =>
            rows.filter(
              (row: any) =>
                (!row.seller_type || row.seller_type === sellerType) &&
                (!row.country || row.country.toLowerCase() === country.toLowerCase()),
            );
          const result = {
            fields: matches(fields.data ?? []),
            documents: matches(documents.data ?? []),
            agreements: agreements.data ?? [],
          };
          return applySecurityHeaders(new Response(JSON.stringify(result), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 401, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application" && request.method === "GET") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const { data, error } = await supabase
            .from("seller_applications")
            .select("*")
            .eq("profile_id", profileId)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify(data ?? null), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 401, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/draft" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const { applicationId, sellerType, country, personalDetails, businessDetails, storeDetails } = body;

          // Validate seller type
          const validTypes = ["individual", "sole_proprietor", "company", "other"];
          if (!validTypes.includes(sellerType)) throw new Error("Invalid seller type");

          // Find or create application
          let appId = applicationId as string | null;
          if (!appId) {
            const { data: existing } = await supabase
              .from("seller_applications")
              .select("id")
              .eq("profile_id", profileId)
              .in("status", ["draft", "action_required"])
              .order("updated_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            appId = existing?.id ?? null;
          }

          if (appId) {
            // Update existing draft
            const { error } = await supabase.from("seller_applications").update({
              seller_type: sellerType,
              country,
              personal_details: personalDetails ?? {},
              business_details: businessDetails ?? {},
              store_details: storeDetails ?? {},
              updated_at: new Date().toISOString(),
            }).eq("id", appId).eq("profile_id", profileId);
            if (error) throw error;
          } else {
            // Create new draft - generate application number
            const num = `APP-${Date.now().toString(36).toUpperCase()}`;
            const { data: newApp, error } = await supabase.from("seller_applications").insert({
              profile_id: profileId,
              application_number: num,
              seller_type: sellerType,
              country,
              status: "draft",
              personal_details: personalDetails ?? {},
              business_details: businessDetails ?? {},
              store_details: storeDetails ?? {},
            }).select("id").single();
            if (error) throw error;
            appId = newApp.id;
          }

          return applySecurityHeaders(new Response(JSON.stringify({ applicationId: appId }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/payout" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const { applicationId, accountHolderName, bankName, accountNumber, accountType, branchCode, country, currency } = body;
          // Verify ownership
          const { data: app } = await supabase.from("seller_applications").select("id,status").eq("id", applicationId).eq("profile_id", profileId).single();
          if (!app) throw new Error("Application not found");
          if (!["draft", "action_required"].includes(app.status)) throw new Error("Application is not editable");
          // Store as JSON in store_details.payout_info (no vault access from here; we store masked)
          const masked = accountNumber ? `****${accountNumber.slice(-4)}` : "";
          const { error } = await supabase.from("seller_applications").update({
            store_details: supabase.rpc ? undefined : undefined, // placeholder; actual update below
            updated_at: new Date().toISOString(),
          }).eq("id", applicationId);
          // We'll store payout data directly in a jsonb column or a dedicated table if available
          // For now, update business_details with masked payout info
          const { data: current } = await supabase.from("seller_applications").select("business_details").eq("id", applicationId).single();
          const updatedBusiness = { ...(current?.business_details as any ?? {}), payoutBankName: bankName, payoutAccountType: accountType, payoutMasked: masked, payoutBranchCode: branchCode, payoutCountry: country, payoutCurrency: currency, payoutAccountHolder: accountHolderName };
          const { error: updateError } = await supabase.from("seller_applications").update({ business_details: updatedBusiness, updated_at: new Date().toISOString() }).eq("id", applicationId);
          if (updateError) throw updateError;
          return applySecurityHeaders(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/payout/check" && request.method === "GET") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const applicationId = url.searchParams.get("applicationId");
          if (!applicationId) throw new Error("Missing applicationId");
          const { data: app } = await supabase.from("seller_applications").select("business_details").eq("id", applicationId).eq("profile_id", profileId).single();
          const hasPayout = !!(app?.business_details as any)?.payoutBankName;
          return applySecurityHeaders(new Response(JSON.stringify({ hasPayout }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 401, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/agreement" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const { applicationId, agreementVersionId } = body;
          // Verify ownership
          const { data: app } = await supabase.from("seller_applications").select("id").eq("id", applicationId).eq("profile_id", profileId).single();
          if (!app) throw new Error("Application not found");
          // Upsert acceptance
          const { error } = await supabase.from("seller_agreement_acceptances").upsert({
            application_id: applicationId,
            agreement_version_id: agreementVersionId,
            accepted_at: new Date().toISOString(),
          }, { onConflict: "application_id,agreement_version_id" });
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/submit" && request.method === "POST") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const body = await request.json() as any;
          const { applicationId } = body;
          // Verify ownership and editable status
          const { data: app } = await supabase.from("seller_applications").select("id,status").eq("id", applicationId).eq("profile_id", profileId).single();
          if (!app) throw new Error("Application not found");
          if (!["draft", "action_required"].includes(app.status)) throw new Error("Application cannot be submitted in its current state");
          const { error } = await supabase.from("seller_applications").update({
            status: "submitted",
            submitted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }).eq("id", applicationId);
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { "content-type": "application/json" } }));
        }
      }

      if (url.pathname === "/api/seller/application/documents" && request.method === "GET") {
        try {
          const { profileId, supabase } = await resolveProfileFromFirebaseToken(request);
          const applicationId = url.searchParams.get("applicationId");
          if (!applicationId) throw new Error("Missing applicationId");
          // Verify ownership
          const { data: app } = await supabase.from("seller_applications").select("id").eq("id", applicationId).eq("profile_id", profileId).single();
          if (!app) throw new Error("Application not found");
          const { data, error } = await supabase.from("seller_application_documents").select("*").eq("application_id", applicationId).order("created_at", { ascending: false });
          if (error) throw error;
          return applySecurityHeaders(new Response(JSON.stringify(data ?? []), { status: 200, headers: { "content-type": "application/json" } }));
        } catch (err: any) {
          return applySecurityHeaders(new Response(JSON.stringify({ error: err.message }), { status: 401, headers: { "content-type": "application/json" } }));
        }
      }

      // ─── End seller onboarding API routes ─────────────────────────────────────

      const limited = rateLimitResponse(request);
      if (limited) return limited;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return applySecurityHeaders(await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return applySecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
