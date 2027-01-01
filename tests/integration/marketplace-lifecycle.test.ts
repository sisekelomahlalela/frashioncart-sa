import crypto from "crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { handleServerApiRequest } from "../../frontend/src/server/api";
import { marketplaceEngine } from "../../frontend/src/server/marketplace-engine";
import { generatePayFastSignature } from "../../backend/payments/payfast";
import { resetRateLimiterForTests } from "../../backend/security/rate-limit";

function apiReq(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
    ip?: string;
  } = {},
) {
  const url = new URL(`https://frashioncart.com${path}`);
  const headers: Record<string, string> = {
    "x-forwarded-for": options.ip || "10.0.0.1",
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers || {}),
  };
  let body: string | undefined;
  if (options.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const req = new Request(url, {
    method: options.method || "GET",
    headers,
    body,
  });
  return handleServerApiRequest(req, url);
}

describe("FrashionCart End-to-End Multi-Vendor Marketplace Integration & Security Suite", () => {
  beforeEach(() => {
    process.env.ADMIN_ROOT_PASSWORD = "AdminRoot!TestPassword99";
    process.env.PAYFAST_SANDBOX = "true";
    process.env.PAYFAST_MERCHANT_ID = "10000100";
    process.env.PAYFAST_MERCHANT_KEY = "46f0cd694581a";
    process.env.PAYFAST_PASSPHRASE = "";
    process.env.YOCO_WEBHOOK_SECRET = "whsec_yoco_test_secret_123456";
    marketplaceEngine.resetForTests();
    resetRateLimiterForTests();
  });

  async function registerAndLoginBuyer(email: string, name = "Thabo Mokoena", ip = "10.0.0.10") {
    const [firstName, ...rest] = name.split(" ");
    const regResp = await apiReq("/api/auth/register", {
      method: "POST",
      ip,
      body: {
        email,
        password: "BuyerPass!2026",
        firstName,
        lastName: rest.join(" ") || "Shopper",
        phone: "0821234567",
      },
    });
    expect(regResp?.status).toBe(201);
    const data = (await regResp?.json()) as { token: string; user: { id: string; role: string } };
    expect(data.user.role).toBe("customer");
    return data;
  }

  async function loginRootAdmin() {
    const resp = await apiReq("/api/auth/admin/login", {
      method: "POST",
      ip: "10.0.0.2",
      body: {
        email: "support@frashioncart.co.za",
        password: process.env.ADMIN_ROOT_PASSWORD,
      },
    });
    expect(resp?.status).toBe(200);
    return (await resp?.json()) as { token: string; user: { id: string; role: string } };
  }

  async function createApprovedSeller(
    email: string,
    brandName: string,
    adminToken: string,
    ip = "10.0.0.20",
  ) {
    const regResp = await apiReq("/api/auth/register", {
      method: "POST",
      ip,
      body: {
        email,
        password: "SellerPass!2026",
        firstName: brandName,
        lastName: "Studio",
        isSeller: true,
        brandName,
      },
    });
    expect(regResp?.status).toBe(201);
    const regData = (await regResp?.json()) as { token: string; user: { id: string; sellerStatus: string } };
    expect(regData.user.sellerStatus).toBe("pending");

    // Seller cannot publish products prior to admin verification
    const deniedProdResp = await apiReq("/api/products", {
      method: "POST",
      token: regData.token,
      body: {
        name: "Unauthorized Silk Coat",
        price: 1200,
        category: "Outerwear",
        gender: "Women",
        sizes: ["S", "M"],
        colors: [{ name: "Black", hex: "#000000" }],
        image: "/images/test.jpg",
        stock: 3,
      },
    });
    expect(deniedProdResp?.status).toBe(403);

    // Admin approves seller
    const approveResp = await apiReq(`/api/admin/sellers/${regData.user.id}/approve`, {
      method: "POST",
      token: adminToken,
      body: { notes: "CIPC & SARS KYC Verified" },
    });
    expect(approveResp?.status).toBe(200);

    // Re-login to obtain updated seller session claim
    const loginResp = await apiReq("/api/auth/login", {
      method: "POST",
      ip,
      body: { email, password: "SellerPass!2026" },
    });
    const loginData = (await loginResp?.json()) as { token: string; user: { id: string; role: string; sellerStatus: string } };
    expect(loginData.user.role).toBe("seller");
    expect(loginData.user.sellerStatus).toBe("approved");
    return loginData;
  }

  it("1. Unauthenticated visitor permissions: can browse public listings, blocked on all private/admin APIs", async () => {
    const pub = await apiReq("/api/products");
    expect(pub?.status).toBe(200);

    const orders = await apiReq("/api/orders");
    expect(orders?.status).toBe(401);

    const tickets = await apiReq("/api/tickets");
    expect(tickets?.status).toBe(401);

    const messages = await apiReq("/api/messages");
    expect(messages?.status).toBe(401);

    const emailDiag = await apiReq("/api/admin/email/diagnostic");
    expect(emailDiag?.status).toBe(401);
  });

  it("2. Buyer auth lifecycle: registration, wrong password rejection, password reset & change, and POPIA deletion preserving financial ledger", async () => {
    const { token, user } = await registerAndLoginBuyer("buyer.auth@example.com");

    // Bad password rejected
    const badLogin = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "buyer.auth@example.com", password: "WrongPassword" },
    });
    expect(badLogin?.status).toBe(401);

    // Password recovery flow
    const resetReq = await apiReq("/api/auth/password-reset", {
      method: "POST",
      body: { email: "buyer.auth@example.com" },
    });
    expect(resetReq?.status).toBe(200);
    const resetJson = (await resetReq?.json()) as { devResetToken?: string };
    expect(resetJson.devResetToken).toBeTruthy();

    const resetConfirm = await apiReq("/api/auth/password-reset", {
      method: "POST",
      body: { token: resetJson.devResetToken, newPassword: "RecoveredPass!2026" },
    });
    expect(resetConfirm?.status).toBe(200);

    const loginNew = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "buyer.auth@example.com", password: "RecoveredPass!2026" },
    });
    expect(loginNew?.status).toBe(200);

    // Create product via admin + seller so buyer has an order before POPIA deletion
    const admin = await loginRootAdmin();
    const seller = await createApprovedSeller("atelier.popia@example.com", "Atelier Popia", admin.token);
    const prodRes = await apiReq("/api/products", {
      method: "POST",
      token: seller.token,
      body: {
        name: "Kente Coat",
        price: 1000,
        category: "Outerwear",
        gender: "Unisex",
        sizes: ["M"],
        colors: [{ name: "Ochre", hex: "#cc8800" }],
        image: "/images/kente.jpg",
        stock: 5,
      },
    });
    const prodJson = (await prodRes?.json()) as { product: { id: string } };
    await apiReq(`/api/admin/products/${prodJson.product.id}/moderation`, {
      method: "PATCH",
      token: admin.token,
      body: { status: "published" },
    });

    const orderResp = await apiReq("/api/orders", {
      method: "POST",
      token,
      body: {
        customerEmail: "buyer.auth@example.com",
        customerName: "Thabo Mokoena",
        items: [{ productId: prodJson.product.id, quantity: 1 }],
        shippingAddress: {
          fullName: "Thabo Mokoena",
          street: "12 Rivonia Rd",
          city: "Sandton",
          province: "Gauteng",
          postalCode: "2196",
          phone: "0821234567",
        },
        paymentMethod: "cod",
      },
    });
    expect(orderResp?.status).toBe(201);
    const orderJson = (await orderResp?.json()) as { order: { id: string } };

    // POPIA delete/anonymize account -> clears PII but keeps order financial ledger intact
    const delResp = await apiReq("/api/account", { method: "DELETE", token });
    expect(delResp?.status).toBe(200);

    const persistedOrder = marketplaceEngine.orders.get(orderJson.order.id);
    expect(persistedOrder).toBeDefined();
    expect(persistedOrder?.customerEmail).toContain("redacted.frashioncart.local");
    expect(persistedOrder?.customerName).toBe("Deleted Account");
    expect(persistedOrder?.totalAmount).toBe(1120); // R1000 + R120 FLAT_SHIPPING_FEE

    const deletedUser = marketplaceEngine.users.get(user.id);
    expect(deletedUser?.isActive).toBe(false);
  });

  it("3. Full cross-system financial & PayFast ITN lifecycle: authoritative pricing, commission, ITN idempotency, failure restock, and payment gating", async () => {
    const admin = await loginRootAdmin();
    const seller = await createApprovedSeller("atelier.fin@example.com", "Maison Cape", admin.token);
    const buyer = await registerAndLoginBuyer("buyer.fin@example.com");

    const createProd = await apiReq("/api/products", {
      method: "POST",
      token: seller.token,
      body: {
        name: "Karoo Wool Blazer",
        price: 1000,
        category: "Tailoring",
        gender: "Women",
        sizes: ["S", "M"],
        colors: [{ name: "Black", hex: "#111111" }],
        image: "/images/blazer.jpg",
        stock: 4,
      },
    });
    const prod = ((await createProd?.json()) as { product: { id: string } }).product;

    // Publish by Admin
    await apiReq(`/api/admin/products/${prod.id}/moderation`, {
      method: "PATCH",
      token: admin.token,
      body: { status: "published" },
    });

    // Place order with PayFast (future gateway regression test enabled explicitly via env) & WELCOME10
    process.env.ALLOW_ONLINE_PAYMENT_RAILS = "true";
    let createOrd: Response | null = null;
    try {
      createOrd = await apiReq("/api/orders", {
        method: "POST",
        token: buyer.token,
        body: {
          customerEmail: "buyer.fin@example.com",
          customerName: "Thabo Mokoena",
          items: [{ productId: prod.id, quantity: 1, size: "M" }],
          shippingAddress: {
            fullName: "Thabo Mokoena",
            street: "44 Kloof St",
            city: "Cape Town",
            province: "Western Cape",
            postalCode: "8001",
            phone: "0821112233",
          },
          paymentMethod: "payfast",
          couponCode: "WELCOME10",
        },
      });
    } finally {
      delete process.env.ALLOW_ONLINE_PAYMENT_RAILS;
    }
    expect(createOrd?.status).toBe(201);
    const ordJson = (await createOrd?.json()) as {
      order: {
        id: string;
        orderNumber: string;
        subtotal: number;
        discountAmount: number;
        shippingFee: number;
        totalAmount: number;
        paymentStatus: string;
        items: Array<{ id: string; commissionAmount: number; sellerEarning: number }>;
      };
    };

    expect(ordJson.order.subtotal).toBe(1000);
    expect(ordJson.order.discountAmount).toBe(100);
    expect(ordJson.order.shippingFee).toBe(120);
    expect(ordJson.order.totalAmount).toBe(1020);
    expect(ordJson.order.items[0].commissionAmount).toBe(100); // 10% platform commission
    expect(ordJson.order.items[0].sellerEarning).toBe(900);
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(3);

    // Buyer cannot ship unpaid online order & Seller cannot ship before payment clears
    const prematureShip = await apiReq(
      `/api/orders/${ordJson.order.id}/items/${ordJson.order.items[0].id}`,
      {
        method: "PATCH",
        token: seller.token,
        body: { status: "shipped", carrier: "Courier Guy", trackingNumber: "CG123" },
      },
    );
    expect(prematureShip?.status).toBe(409);

    // Initiate PayFast checkout payload: server computes exact amount "1020.00"
    const pfInit = await apiReq("/api/payments/payfast/checkout", {
      method: "POST",
      token: buyer.token,
      body: { orderId: ordJson.order.id },
    });
    expect(pfInit?.status).toBe(200);
    const pfData = (await pfInit?.json()) as { fields: Record<string, string> };
    expect(pfData.fields.amount).toBe("1020.00");

    // Tampered PayFast ITN (amount_gross changed to 10.00) must be rejected
    const badFields: Record<string, string> = {
      m_payment_id: ordJson.order.id,
      pf_payment_id: "PF_TAMPER_1",
      payment_status: "COMPLETE",
      item_name: `FrashionCart Order ${ordJson.order.orderNumber}`,
      amount_gross: "10.00",
      amount_fee: "-1.00",
      amount_net: "9.00",
      custom_str1: ordJson.order.id,
    };
    badFields.signature = await generatePayFastSignature(badFields);
    const tamperedResp = await apiReq("/api/webhooks/payfast", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      rawBody: new URLSearchParams(badFields).toString(),
    });
    expect(tamperedResp?.status).toBe(400);

    // Valid PayFast ITN COMPLETE -> order paid & confirmed
    const validFields: Record<string, string> = {
      m_payment_id: ordJson.order.id,
      pf_payment_id: "PF_LIVE_99001",
      payment_status: "COMPLETE",
      item_name: `FrashionCart Order ${ordJson.order.orderNumber}`,
      amount_gross: "1020.00",
      amount_fee: "-25.00",
      amount_net: "995.00",
      custom_str1: ordJson.order.id,
    };
    validFields.signature = await generatePayFastSignature(validFields);
    const itnBody = new URLSearchParams(validFields).toString();
    const okItn = await apiReq("/api/webhooks/payfast", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      rawBody: itnBody,
    });
    expect(okItn?.status).toBe(200);
    const okItnJson = (await okItn?.json()) as {
      deduplicated: boolean;
      orderPaymentStatus: string;
      orderStatus: string;
    };
    expect(okItnJson.deduplicated).toBe(false);
    expect(okItnJson.orderPaymentStatus).toBe("paid");
    expect(okItnJson.orderStatus).toBe("confirmed");

    // Replay same ITN -> deduplicated idempotency
    const replayItn = await apiReq("/api/webhooks/payfast", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      rawBody: itnBody,
    });
    expect(replayItn?.status).toBe(200);
    expect(((await replayItn?.json()) as { deduplicated: boolean }).deduplicated).toBe(true);

    // Now seller CAN ship paid order
    const shipOk = await apiReq(
      `/api/orders/${ordJson.order.id}/items/${ordJson.order.items[0].id}`,
      {
        method: "PATCH",
        token: seller.token,
        body: { status: "shipped", carrier: "Courier Guy", trackingNumber: "CG123" },
      },
    );
    expect(shipOk?.status).toBe(200);

    // Place second order and simulate PayFast FAILED ITN -> stock must restore back to 3!
    process.env.ALLOW_ONLINE_PAYMENT_RAILS = "true";
    let ord2Resp: Response | null = null;
    try {
      ord2Resp = await apiReq("/api/orders", {
        method: "POST",
        token: buyer.token,
        body: {
          customerEmail: "buyer.fin@example.com",
          customerName: "Thabo Mokoena",
          items: [{ productId: prod.id, quantity: 2 }],
          shippingAddress: {
            fullName: "Thabo Mokoena",
            street: "44 Kloof St",
            city: "Cape Town",
            province: "Western Cape",
            postalCode: "8001",
            phone: "0821112233",
          },
          paymentMethod: "payfast",
        },
      });
    } finally {
      delete process.env.ALLOW_ONLINE_PAYMENT_RAILS;
    }
    expect(ord2Resp?.status).toBe(201);
    const ord2 = ((await ord2Resp?.json()) as { order: { id: string; orderNumber: string; totalAmount: number } }).order;
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(1);

    const failFields: Record<string, string> = {
      m_payment_id: ord2.id,
      pf_payment_id: "PF_FAIL_99002",
      payment_status: "FAILED",
      item_name: `FrashionCart Order ${ord2.orderNumber}`,
      amount_gross: ord2.totalAmount.toFixed(2),
      custom_str1: ord2.id,
    };
    failFields.signature = await generatePayFastSignature(failFields);
    const failItn = await apiReq("/api/webhooks/payfast", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      rawBody: new URLSearchParams(failFields).toString(),
    });
    expect(failItn?.status).toBe(200);
    // Stock restored from 1 back to 3!
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(3);
  });

  it("4. Concurrent last-unit race condition protection: two buyers racing for final unit cannot oversell", async () => {
    const admin = await loginRootAdmin();
    const seller = await createApprovedSeller("atelier.race@example.com", "Last Piece Atelier", admin.token);
    const buyerA = await registerAndLoginBuyer("buyer.raceA@example.com", "Buyer Alpha", "10.0.1.1");
    const buyerB = await registerAndLoginBuyer("buyer.raceB@example.com", "Buyer Beta", "10.0.1.2");

    const prodRes = await apiReq("/api/products", {
      method: "POST",
      token: seller.token,
      body: {
        name: "Bespoke Bead Dress",
        price: 2500,
        category: "Dresses",
        gender: "Women",
        sizes: ["M"],
        colors: [{ name: "Ivory", hex: "#fffff0" }],
        image: "/images/dress.jpg",
        stock: 1,
      },
    });
    const prod = ((await prodRes?.json()) as { product: { id: string } }).product;
    await apiReq(`/api/admin/products/${prod.id}/moderation`, {
      method: "PATCH",
      token: admin.token,
      body: { status: "published" },
    });

    const payloadA = {
      customerEmail: "buyer.raceA@example.com",
      customerName: "Buyer Alpha",
      items: [{ productId: prod.id, quantity: 1 }],
      shippingAddress: {
        fullName: "Buyer Alpha",
        street: "1 Adderley St",
        city: "Cape Town",
        province: "Western Cape",
        postalCode: "8000",
        phone: "0820001111",
      },
      paymentMethod: "cod",
    };
    const payloadB = {
      customerEmail: "buyer.raceB@example.com",
      customerName: "Buyer Beta",
      items: [{ productId: prod.id, quantity: 1 }],
      shippingAddress: {
        fullName: "Buyer Beta",
        street: "2 Long St",
        city: "Cape Town",
        province: "Western Cape",
        postalCode: "8000",
        phone: "0820002222",
      },
      paymentMethod: "cod",
    };

    const [respA, respB] = await Promise.all([
      apiReq("/api/orders", { method: "POST", token: buyerA.token, body: payloadA, ip: "10.0.2.1" }),
      apiReq("/api/orders", { method: "POST", token: buyerB.token, body: payloadB, ip: "10.0.2.2" }),
    ]);

    const statuses = [respA?.status, respB?.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(0);
  });

  it("5. Seller suspension, reactivation, Yoco webhook verification & cross-tenant IDOR isolation", async () => {
    const admin = await loginRootAdmin();
    const sellerA = await createApprovedSeller("sellerA@example.com", "Brand Alpha", admin.token, "10.0.3.1");
    const sellerB = await createApprovedSeller("sellerB@example.com", "Brand Beta", admin.token, "10.0.3.2");
    const buyer1 = await registerAndLoginBuyer("buyer1@example.com", "One Buyer", "10.0.3.3");
    const buyer2 = await registerAndLoginBuyer("buyer2@example.com", "Two Buyer", "10.0.3.4");

    // Seller A creates product
    const pRes = await apiReq("/api/products", {
      method: "POST",
      token: sellerA.token,
      body: {
        name: "Suede Jacket",
        price: 1800,
        category: "Outerwear",
        gender: "Men",
        sizes: ["L"],
        colors: [{ name: "Tan", hex: "#b98a5a" }],
        image: "/images/jacket.jpg",
        stock: 5,
      },
    });
    const prod = ((await pRes?.json()) as { product: { id: string } }).product;
    await apiReq(`/api/admin/products/${prod.id}/moderation`, {
      method: "PATCH",
      token: admin.token,
      body: { status: "published" },
    });

    // IDOR: Seller B cannot modify or delete Seller A's product
    const idorEdit = await apiReq(`/api/products/${prod.id}`, {
      method: "PATCH",
      token: sellerB.token,
      body: { price: 1 },
    });
    expect(idorEdit?.status).toBe(403);

    // Admin suspends Seller A -> product vanishes from public listing & Seller A blocked from creating new items
    const susp = await apiReq(`/api/admin/sellers/${sellerA.user.id}/suspend`, {
      method: "POST",
      token: admin.token,
      body: { reason: "Quality inspection" },
    });
    expect(susp?.status).toBe(200);

    const pubListSuspended = (await (await apiReq("/api/products"))?.json()) as {
      products: Array<{ id: string }>;
    };
    expect(pubListSuspended.products.some((p) => p.id === prod.id)).toBe(false);

    // Reactivate Seller A -> product restored
    const react = await apiReq(`/api/admin/sellers/${sellerA.user.id}/reactivate`, {
      method: "POST",
      token: admin.token,
      body: { notes: "Cleared" },
    });
    expect(react?.status).toBe(200);
    const pubListRestored = (await (await apiReq("/api/products"))?.json()) as {
      products: Array<{ id: string }>;
    };
    expect(pubListRestored.products.some((p) => p.id === prod.id)).toBe(true);

    // Yoco order + HMAC-SHA256 webhook verification (gateway module regression test)
    process.env.ALLOW_ONLINE_PAYMENT_RAILS = "true";
    let yocoOrdResp: Response | null = null;
    try {
      yocoOrdResp = await apiReq("/api/orders", {
        method: "POST",
        token: buyer1.token,
        body: {
          customerEmail: "buyer1@example.com",
          customerName: "One Buyer",
          items: [{ productId: prod.id, quantity: 1 }],
          shippingAddress: {
            fullName: "One Buyer",
            street: "1 Main Rd",
            city: "Johannesburg",
            province: "Gauteng",
            postalCode: "2001",
            phone: "0825551234",
          },
          paymentMethod: "yoco",
        },
      });
    } finally {
      delete process.env.ALLOW_ONLINE_PAYMENT_RAILS;
    }
    expect(yocoOrdResp?.status).toBe(201);
    const yocoOrder = ((await yocoOrdResp?.json()) as { order: { id: string; totalAmount: number } }).order;

    // Unauthenticated & Buyer 2 cannot view Buyer 1's order status (IDOR)
    const unauthOrderStatus = await apiReq(`/api/orders/${yocoOrder.id}/status`);
    expect(unauthOrderStatus?.status).toBe(401);
    const idorOrderStatus = await apiReq(`/api/orders/${yocoOrder.id}/status`, {
      token: buyer2.token,
    });
    expect(idorOrderStatus?.status).toBe(403);

    // Invalid Yoco webhook rejected
    const yocoBody = JSON.stringify({
      id: "evt_yoco_001",
      type: "payment.succeeded",
      data: {
        id: "ch_yoco_001",
        amount: Math.round(yocoOrder.totalAmount * 100),
        currency: "ZAR",
        status: "successful",
        metadata: { order_id: yocoOrder.id },
      },
    });
    const badYoco = await apiReq("/api/webhooks/yoco", {
      method: "POST",
      rawBody: yocoBody,
      headers: { "webhook-signature": "invalid-sig" },
    });
    expect(badYoco?.status).toBe(401);

    // Valid Yoco webhook marks paid (Yoco uses lowercase hex HMAC-SHA256)
    const validYocoSig = crypto
      .createHmac("sha256", process.env.YOCO_WEBHOOK_SECRET!)
      .update(yocoBody)
      .digest("hex");
    const okYoco = await apiReq("/api/webhooks/yoco", {
      method: "POST",
      rawBody: yocoBody,
      headers: { "webhook-signature": validYocoSig },
    });
    expect(okYoco?.status).toBe(200);
    expect(((await okYoco?.json()) as { paymentStatus: string }).paymentStatus).toBe("paid");

    // Communication privacy: Buyer 1 messages Seller A, Seller A sees & replies, Buyer 2 cannot hijack thread
    const msgResp = await apiReq("/api/messages", {
      method: "POST",
      token: buyer1.token,
      body: { sellerId: sellerA.user.id, productId: prod.id, text: "Is leather conditioned?" },
    });
    expect(msgResp?.status).toBe(200);
    const thrId = ((await msgResp?.json()) as { thread: { id: string } }).thread.id;

    const hijack = await apiReq("/api/messages", {
      method: "POST",
      token: buyer2.token,
      body: { threadId: thrId, text: "Stealing thread" },
    });
    expect(hijack?.status).toBe(403);

    const sellerInbox = (await (await apiReq("/api/messages", { token: sellerA.token }))?.json()) as {
      threads: Array<{ id: string }>;
    };
    expect(sellerInbox.threads.some((t) => t.id === thrId)).toBe(true);
  });

  it("6. Session logout invalidation & full Admin Governance API lifecycle (overview, payouts, refunds, ticket triage, reviews, settings)", async () => {
    const admin = await loginRootAdmin();
    const seller = await createApprovedSeller("gov.seller@example.com", "Gov Atelier", admin.token, "10.0.4.1");
    const buyer = await registerAndLoginBuyer("gov.buyer@example.com", "Nomsa Khumalo", "10.0.4.2");

    // 1. Logout invalidation: buyer token stops working immediately after /api/auth/logout
    const preLogout = await apiReq("/api/orders", { token: buyer.token });
    expect(preLogout?.status).toBe(200);
    const logoutResp = await apiReq("/api/auth/logout", { method: "POST", token: buyer.token });
    expect(logoutResp?.status).toBe(200);
    const postLogout = await apiReq("/api/orders", { token: buyer.token });
    expect(postLogout?.status).toBe(401);

    // Re-login buyer for ticket + order flow
    const reLogin = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "gov.buyer@example.com", password: "BuyerPass!2026" },
    });
    const buyerFresh = ((await reLogin?.json()) as { token: string }).token;

    // 2. Seller creates piece, buyer orders via COD
    const pRes = await apiReq("/api/products", {
      method: "POST",
      token: seller.token,
      body: {
        name: "Zulu Silk Scarf",
        price: 1600,
        category: "Accessories",
        gender: "Unisex",
        sizes: ["OS"],
        colors: [{ name: "Gold", hex: "#c9a15a" }],
        image: "/images/scarf.jpg",
        stock: 3,
      },
    });
    const prod = ((await pRes?.json()) as { product: { id: string } }).product;

    const ordRes = await apiReq("/api/orders", {
      method: "POST",
      token: buyerFresh,
      body: {
        customerEmail: "gov.buyer@example.com",
        customerName: "Nomsa Khumalo",
        items: [{ productId: prod.id, quantity: 1 }],
        shippingAddress: {
          fullName: "Nomsa Khumalo",
          street: "88 Vilakazi St",
          city: "Soweto",
          province: "Gauteng",
          postalCode: "1804",
          phone: "0824445566",
        },
        paymentMethod: "cod",
      },
    });
    expect(ordRes?.status).toBe(201);
    const ord = ((await ordRes?.json()) as { order: { id: string; items: Array<{ id: string }> } }).order;
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(2);

    // 3. Buyer opens support ticket -> Admin adds internal staff note + public reply -> Buyer NEVER sees internal note!
    const tktResp = await apiReq("/api/tickets", {
      method: "POST",
      token: buyerFresh,
      body: { subject: "Courier ETA", category: "delivery", message: "When does my scarf ship?" },
    });
    expect(tktResp?.status).toBe(201);
    const tktId = ((await tktResp?.json()) as { ticket: { id: string } }).ticket.id;

    // Non-admin blocked from admin endpoints
    expect((await apiReq("/api/admin/overview", { token: buyerFresh }))?.status).toBe(403);

    await apiReq(`/api/admin/tickets/${tktId}`, {
      method: "PATCH",
      token: admin.token,
      body: { replyText: "Internal flag: VIP priority buyer", isInternal: true },
    });
    await apiReq(`/api/admin/tickets/${tktId}`, {
      method: "PATCH",
      token: admin.token,
      body: { status: "in_progress", replyText: "Dispatched with Courier Guy tomorrow morning.", isInternal: false },
    });

    const buyerTickets = (await (await apiReq("/api/tickets", { token: buyerFresh }))?.json()) as {
      tickets: Array<{ id: string; messages: Array<{ text: string; isInternal?: boolean }> }>;
    };
    const buyerTkt = buyerTickets.tickets.find((t) => t.id === tktId);
    expect(buyerTkt?.messages.some((m) => m.text.includes("Courier Guy"))).toBe(true);
    expect(buyerTkt?.messages.some((m) => m.text.includes("VIP priority"))).toBe(false);

    // 4. Admin records Seller Payout, Settings update, Review moderation, and Order Refund (with restock!)
    const payoutRes = await apiReq("/api/admin/payouts", {
      method: "POST",
      token: admin.token,
      body: {
        sellerId: seller.user.id,
        brandName: "Gov Atelier",
        amount: 1440,
        ordersCount: 1,
        bankName: "FNB",
        accountNumberMasked: "••••8812",
      },
    });
    expect(payoutRes?.status).toBe(201);

    const settingsRes = await apiReq("/api/admin/settings", {
      method: "PATCH",
      token: admin.token,
      body: { enableCodPayments: false, minOrderForFreeShipping: 1200 },
    });
    expect(settingsRes?.status).toBe(200);

    const revMod = await apiReq("/api/admin/reviews/rev_sample_1", {
      method: "PATCH",
      token: admin.token,
      body: { status: "rejected", reason: "Off-topic spam" },
    });
    expect(revMod?.status).toBe(200);

    const codPaidRes = await apiReq(`/api/admin/orders/${ord.id}/cod-collected`, {
      method: "POST",
      token: admin.token,
      body: { receiptNumber: "COD-TEST-1" },
    });
    expect(codPaidRes?.status).toBe(200);

    const refundRes = await apiReq("/api/admin/refunds", {
      method: "POST",
      token: admin.token,
      body: { orderId: ord.id, itemId: ord.items[0].id, reason: "Approved return", restock: true },
    });
    expect(refundRes?.status).toBe(200);
    expect(marketplaceEngine.orders.get(ord.id)?.paymentStatus).toBe("refunded");
    expect(marketplaceEngine.products.get(prod.id)?.stock).toBe(3);

    // Overview & Audit trail verify every action recorded
    const overviewRes = await apiReq("/api/admin/overview", { token: admin.token });
    expect(overviewRes?.status).toBe(200);
    const overview = (await overviewRes?.json()) as {
      metrics: { payoutsCount: number; ordersCount: number };
      auditLogs: Array<{ action: string }>;
    };
    expect(overview.metrics.payoutsCount).toBe(1);
    expect(overview.auditLogs.some((a) => a.action === "REFUND_PROCESSED")).toBe(true);
    expect(overview.auditLogs.some((a) => a.action === "SELLER_PAYOUT_EXECUTED")).toBe(true);
    expect(overview.auditLogs.some((a) => a.action === "PLATFORM_SETTINGS_UPDATED")).toBe(true);
  });

  it("7. Production fail-closed enforcement: aborts writes and reads with HTTP 503 when durable PostgreSQL or signing secret is unavailable", async () => {
    const origRequireDb = process.env.REQUIRE_PERSISTENT_DB;
    const origAllowMem = process.env.ALLOW_MEMORY_STORE;
    const origSbUrl = process.env.SUPABASE_URL;
    const origSbService = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const origSessionSecret = process.env.AUTH_SESSION_SECRET;
    const origNodeEnv = process.env.NODE_ENV;

    try {
      delete process.env.SUPABASE_URL;
      delete process.env.VITE_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      process.env.REQUIRE_PERSISTENT_DB = "true";
      delete process.env.ALLOW_MEMORY_STORE;
      process.env.AUTH_SESSION_SECRET = "temp-secret-for-db-check";

      const prodFail = await apiReq("/api/products");
      expect(prodFail?.status).toBe(503);
      const prodJson = (await prodFail?.json()) as { ok: boolean; code: string };
      expect(prodJson.ok).toBe(false);
      expect(prodJson.code).toBe("DB_UNAVAILABLE");

      const regFail = await apiReq("/api/auth/register", {
        method: "POST",
        body: {
          email: "unpersisted@example.com",
          password: "Password!2026",
          firstName: "No",
          lastName: "Persist",
        },
      });
      expect(regFail?.status).toBe(503);
      expect(marketplaceEngine.users.size).toBe(2); // only 2 seeded admins; buyer was NOT created in memory!

      // Health DB reports 503 configured: false
      const healthDb = await apiReq("/api/health/db");
      expect(healthDb?.status).toBe(503);
      const healthJson = (await healthDb?.json()) as { ok: boolean; configured: boolean; strictMode: boolean };
      expect(healthJson.configured).toBe(false);
      expect(healthJson.strictMode).toBe(true);

      // Production signing secret missing fails closed cleanly
      delete process.env.AUTH_SESSION_SECRET;
      delete process.env.SESSION_SECRET;
      process.env.NODE_ENV = "production";
      const secretFail = await apiReq("/api/auth/login", {
        method: "POST",
        body: { email: "x@example.com", password: "Password!2026" },
      });
      expect(secretFail?.status).toBe(503);
      expect(((await secretFail?.json()) as { code: string }).code).toBe("AUTH_SECRET_MISSING");
    } finally {
      if (origRequireDb !== undefined) process.env.REQUIRE_PERSISTENT_DB = origRequireDb;
      else delete process.env.REQUIRE_PERSISTENT_DB;
      if (origAllowMem !== undefined) process.env.ALLOW_MEMORY_STORE = origAllowMem;
      else delete process.env.ALLOW_MEMORY_STORE;
      if (origSbUrl !== undefined) process.env.SUPABASE_URL = origSbUrl;
      if (origSbService !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = origSbService;
      if (origSessionSecret !== undefined) process.env.AUTH_SESSION_SECRET = origSessionSecret;
      else delete process.env.AUTH_SESSION_SECRET;
      process.env.NODE_ENV = origNodeEnv;
    }
  });

  it("8. Admin RBAC scoping, Category/Staff/SellerApplication persistence, Email deduplication, Yoco fail-closed & Refund paid-gate", async () => {
    process.env.ADMIN_FINANCE_PASSWORD = "FinanceAdmin!TestPassword99";
    marketplaceEngine.resetForTests();

    const rootLogin = await apiReq("/api/auth/admin/login", {
      method: "POST",
      body: { email: "support@frashioncart.co.za", password: process.env.ADMIN_ROOT_PASSWORD },
    });
    expect(rootLogin?.status).toBe(200);
    const rootToken = ((await rootLogin?.json()) as { token: string }).token;

    const finLogin = await apiReq("/api/auth/admin/login", {
      method: "POST",
      body: { email: "finance@frashioncart.co.za", password: process.env.ADMIN_FINANCE_PASSWORD },
    });
    expect(finLogin?.status).toBe(200);
    const finToken = ((await finLogin?.json()) as { token: string }).token;

    // Finance Officer CANNOT mutate Marketplace Settings, Categories, Staff RBAC, or Delete Users
    const finSettings = await apiReq("/api/admin/settings", {
      method: "PATCH",
      token: finToken,
      body: { platformCommissionRate: 25 },
    });
    expect(finSettings?.status).toBe(403);

    const finStaff = await apiReq("/api/admin/staff", {
      method: "POST",
      token: finToken,
      body: { fullName: "Unauthorized", email: "x@test.za", role: "super_admin", department: "Ops", permissions: ["*"] },
    });
    expect(finStaff?.status).toBe(403);

    // Super Admin CAN manage Categories & Staff RBAC & Seller Applications
    const catCreate = await apiReq("/api/admin/categories", {
      method: "POST",
      token: rootToken,
      body: { name: "Cape Silk", gender: "Women", description: "Limited Cape Silk" },
    });
    expect(catCreate?.status).toBe(201);
    const catId = ((await catCreate?.json()) as { category: { id: string } }).category.id;

    const catsPublic = await apiReq("/api/categories");
    expect(catsPublic?.status).toBe(200);
    expect(((await catsPublic?.json()) as { categories: Array<{ id: string }> }).categories.some((c) => c.id === catId)).toBe(true);

    // Seller registration + email verification + seller application + rejection/approval
    const buyerReg = await apiReq("/api/auth/register", {
      method: "POST",
      body: {
        email: "seller.app@example.com",
        password: "Password!2026",
        firstName: "Nomsa",
        lastName: "Dlamini",
        isSeller: true,
        brandName: "Nomsa Atelier",
      },
    });
    expect(buyerReg?.status).toBe(201);
    const regJson = (await buyerReg?.json()) as { user: { id: string }; token: string; devVerificationCode?: string };
    expect(regJson.devVerificationCode).toBeTruthy();

    const verifyResp = await apiReq("/api/auth/verify-email", {
      method: "POST",
      token: regJson.token,
      body: { code: regJson.devVerificationCode },
    });
    expect(verifyResp?.status).toBe(200);
    expect(((await verifyResp?.json()) as { user: { emailVerified: boolean } }).user.emailVerified).toBe(true);

    const appSubmit = await apiReq("/api/seller-applications", {
      method: "POST",
      token: regJson.token,
      body: {
        sellerType: "company",
        country: "South Africa",
        status: "submitted",
        personalDetails: { full_name: "Nomsa Dlamini", email: "seller.app@example.com" },
        businessDetails: { registration: "2026/001" },
        storeDetails: { store_name: "Nomsa Atelier" },
      },
    });
    expect(appSubmit?.status).toBe(201);

    const appChanges = await apiReq(`/api/admin/sellers/${regJson.user.id}/request-changes`, {
      method: "POST",
      token: rootToken,
      body: { reason: "Upload certified CIPC copy" },
    });
    expect(appChanges?.status).toBe(200);

    await apiReq(`/api/admin/sellers/${regJson.user.id}/approve`, { method: "POST", token: rootToken });
    const sellerLogin = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "seller.app@example.com", password: "Password!2026" },
    });
    const sellerToken = ((await sellerLogin?.json()) as { token: string }).token;

    const pCreate = await apiReq("/api/products", {
      method: "POST",
      token: sellerToken,
      body: {
        name: "Cape Silk Gown",
        brand: "Nomsa Atelier",
        brandSlug: "nomsa-atelier",
        price: 1500,
        category: "Dresses",
        gender: "Women",
        sizes: ["S", "M"],
        colors: [{ name: "Champagne", hex: "#E6D2B5" }],
        image: "/images/p1.jpg",
        stock: 3,
        description: "Editorial silk piece",
      },
    });
    const prodId = ((await pCreate?.json()) as { product: { id: string } }).product.id;

    // Create Yoco order -> Yoco checkout fails closed 503 when YOCO_SECRET_KEY unset
    const bReg = await apiReq("/api/auth/register", {
      method: "POST",
      body: { email: "yoco.buyer@example.com", password: "Password!2026", firstName: "Yoco", lastName: "Buyer" },
    });
    const bToken = ((await bReg?.json()) as { token: string }).token;
    process.env.ALLOW_ONLINE_PAYMENT_RAILS = "true";
    let ordResp: Response | null = null;
    try {
      ordResp = await apiReq("/api/orders", {
        method: "POST",
        token: bToken,
        body: {
          customerEmail: "yoco.buyer@example.com",
          customerName: "Yoco Buyer",
          items: [{ productId: prodId, quantity: 1 }],
          shippingAddress: { fullName: "Yoco Buyer", street: "1 Main", city: "Cape Town", province: "Western Cape", postalCode: "8001", phone: "0821234567" },
          paymentMethod: "yoco",
        },
      });
    } finally {
      delete process.env.ALLOW_ONLINE_PAYMENT_RAILS;
    }
    const orderId = ((await ordResp?.json()) as { order: { id: string } }).order.id;

    delete process.env.YOCO_SECRET_KEY;
    const yocoInit = await apiReq("/api/payments/yoco/checkout", {
      method: "POST",
      token: bToken,
      body: { orderId },
    });
    expect(yocoInit?.status).toBe(503);

    // Deployed Vercel production/preview without PayFast creds MUST fail closed 503 (never fall back to public sandbox 10000100 or empty passphrase!)
    const origVercelEnv = process.env.VERCEL_ENV;
    const origPfId = process.env.PAYFAST_MERCHANT_ID;
    const origPfKey = process.env.PAYFAST_MERCHANT_KEY;
    const origPfPass = process.env.PAYFAST_PASSPHRASE;
    try {
      process.env.VERCEL_ENV = "production";
      delete process.env.PAYFAST_MERCHANT_ID;
      delete process.env.PAYFAST_MERCHANT_KEY;
      delete process.env.PAYFAST_PASSPHRASE;
      const pfProdFail = await apiReq("/api/payments/payfast/checkout", {
        method: "POST",
        token: bToken,
        body: { orderId },
      });
      expect(pfProdFail?.status).toBe(503);

      const pfItnProdFail = await apiReq("/api/webhooks/payfast", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `m_payment_id=${orderId}&payment_status=COMPLETE&amount_gross=1500.00&signature=fake`,
      });
      expect(pfItnProdFail?.status).toBe(503);
    } finally {
      if (origVercelEnv !== undefined) process.env.VERCEL_ENV = origVercelEnv;
      else delete process.env.VERCEL_ENV;
      if (origPfId !== undefined) process.env.PAYFAST_MERCHANT_ID = origPfId;
      if (origPfKey !== undefined) process.env.PAYFAST_MERCHANT_KEY = origPfKey;
      if (origPfPass !== undefined) process.env.PAYFAST_PASSPHRASE = origPfPass;
    }

    // Unpaid order CANNOT be refunded (prevents false refund marking)
    const unpaidRefund = await apiReq("/api/admin/refunds", {
      method: "POST",
      token: rootToken,
      body: { orderId, reason: "Premature refund attempt" },
    });
    expect(unpaidRefund?.status).toBe(400);

    // Email deduplication: same idempotencyKey sends once and skips duplicate
    await marketplaceEngine.dispatchSystemEmail({
      templateId: "customer_welcome",
      to: "dedup@example.com",
      idempotencyKey: "dedup-test-key-1",
      variables: { customerName: "Dedup" },
    });
    // Mark processed manually to simulate accepted key across calls
    marketplaceEngine.processedEmailIdempotencyKeys.add("dedup-test-key-2");
    const dupCheck = await marketplaceEngine.dispatchSystemEmail({
      templateId: "customer_welcome",
      to: "dedup@example.com",
      idempotencyKey: "dedup-test-key-2",
      variables: { customerName: "Dedup" },
    });
    expect(dupCheck.skipped).toBe(true);
  });

  it("9. COD-only lifecycle: Pending status on creation, delivery leaves payment Pending, Finance RBAC collection, refund & restock", async () => {
    process.env.ADMIN_FINANCE_PASSWORD = "FinanceAdmin!TestPassword99";
    marketplaceEngine.resetForTests();

    const rootLogin = await apiReq("/api/auth/admin/login", {
      method: "POST",
      body: { email: "support@frashioncart.co.za", password: process.env.ADMIN_ROOT_PASSWORD },
    });
    const rootToken = ((await rootLogin?.json()) as { token: string }).token;

    const finLogin = await apiReq("/api/auth/admin/login", {
      method: "POST",
      body: { email: "finance@frashioncart.co.za", password: process.env.ADMIN_FINANCE_PASSWORD },
    });
    const finToken = ((await finLogin?.json()) as { token: string }).token;

    // Seed approved seller and R1,000 product (stock: 5) + high-value R16,000 product
    const selReg = await apiReq("/api/auth/register", {
      method: "POST",
      body: { email: "cod.seller@example.com", password: "Password!2026", firstName: "Cod", lastName: "Seller", isSeller: true, brandName: "COD House" },
    });
    const sellerId = ((await selReg?.json()) as { user: { id: string } }).user.id;
    await apiReq(`/api/admin/sellers/${sellerId}/approve`, { method: "POST", token: rootToken });
    const selLogin = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "cod.seller@example.com", password: "Password!2026" },
    });
    const sellerToken = ((await selLogin?.json()) as { token: string }).token;

    const p1Res = await apiReq("/api/products", {
      method: "POST",
      token: sellerToken,
      body: {
        name: "COD Tailored Jacket",
        brand: "COD House",
        brandSlug: "cod-house",
        price: 1000,
        category: "Outerwear",
        gender: "Women",
        sizes: ["M"],
        colors: [{ name: "Espresso", hex: "#3b2314" }],
        image: "/images/p1.jpg",
        stock: 5,
        description: "COD lifecycle test jacket",
      },
    });
    const prodId = ((await p1Res?.json()) as { product: { id: string } }).product.id;

    const p2Res = await apiReq("/api/products", {
      method: "POST",
      token: sellerToken,
      body: {
        name: "Couture R16k Gown",
        brand: "COD House",
        brandSlug: "cod-house",
        price: 16000,
        category: "Dresses",
        gender: "Women",
        sizes: ["M"],
        colors: [{ name: "Gold", hex: "#d4af37" }],
        image: "/images/p1.jpg",
        stock: 2,
        description: "High-value cap test item",
      },
    });
    const highProdId = ((await p2Res?.json()) as { product: { id: string } }).product.id;

    // Register buyer
    const bReg = await apiReq("/api/auth/register", {
      method: "POST",
      body: { email: "cod.buyer@example.com", password: "Password!2026", firstName: "Cod", lastName: "Buyer" },
    });
    const buyerToken = ((await bReg?.json()) as { token: string }).token;

    // R15,000 COD cap is enforced cleanly (R16,000 rejected 400)
    const capRes = await apiReq("/api/orders", {
      method: "POST",
      token: buyerToken,
      body: {
        customerEmail: "cod.buyer@example.com",
        customerName: "Cod Buyer",
        items: [{ productId: highProdId, quantity: 1 }],
        shippingAddress: { fullName: "Cod Buyer", street: "10 Sandton Dr", city: "Johannesburg", province: "Gauteng", postalCode: "2196", phone: "0821112233" },
        paymentMethod: "cod",
      },
    });
    expect(capRes?.status).toBe(400);

    // 1. Create COD order -> paymentStatus starts strictly as "pending", stock decrements 5 -> 3
    const ordRes = await apiReq("/api/orders", {
      method: "POST",
      token: buyerToken,
      body: {
        customerEmail: "cod.buyer@example.com",
        customerName: "Cod Buyer",
        items: [{ productId: prodId, quantity: 2 }],
        shippingAddress: { fullName: "Cod Buyer", street: "10 Sandton Dr", city: "Johannesburg", province: "Gauteng", postalCode: "2196", phone: "0821112233" },
        paymentMethod: "cod",
      },
    });
    expect(ordRes?.status).toBe(201);
    const createdOrder = ((await ordRes?.json()) as { order: { id: string; paymentMethod: string; paymentStatus: string; status: string; items: Array<{ id: string }> } }).order;
    expect(createdOrder.paymentMethod).toBe("cod");
    expect(createdOrder.paymentStatus).toBe("pending");
    expect(createdOrder.status).toBe("pending");
    expect(marketplaceEngine.products.get(prodId)?.stock).toBe(3);

    // 2. Unpaid COD order cannot be refunded
    const unpaidRef = await apiReq("/api/admin/refunds", {
      method: "POST",
      token: finToken,
      body: { orderId: createdOrder.id, reason: "Unpaid test" },
    });
    expect(unpaidRef?.status).toBe(400);

    // 3. Delivering the COD order does NOT auto-mark payment as "paid"
    const delivRes = await apiReq(`/api/orders/${createdOrder.id}/items/${createdOrder.items[0].id}`, {
      method: "PATCH",
      token: sellerToken,
      body: { status: "delivered" },
    });
    expect(delivRes?.status).toBe(200);
    const deliveredOrder = ((await delivRes?.json()) as { order: { status: string; paymentStatus: string } }).order;
    expect(deliveredOrder.status).toBe("delivered");
    expect(deliveredOrder.paymentStatus).toBe("pending");

    // 4. Non-admin roles CANNOT confirm COD cash collection (401 unauth, 403 buyer, 403 seller)
    expect((await apiReq(`/api/admin/orders/${createdOrder.id}/cod-collected`, { method: "POST" }))?.status).toBe(401);
    expect((await apiReq(`/api/admin/orders/${createdOrder.id}/cod-collected`, { method: "POST", token: buyerToken }))?.status).toBe(403);
    expect((await apiReq(`/api/admin/orders/${createdOrder.id}/cod-collected`, { method: "POST", token: sellerToken }))?.status).toBe(403);

    // 5. Authorized Finance Officer confirms cash collection with receipt reference
    const collectRes = await apiReq(`/api/admin/orders/${createdOrder.id}/cod-collected`, {
      method: "POST",
      token: finToken,
      body: { receiptNumber: "COD-REF-991" },
    });
    expect(collectRes?.status).toBe(200);
    const paidOrder = ((await collectRes?.json()) as { order: { paymentStatus: string; notes?: string } }).order;
    expect(paidOrder.paymentStatus).toBe("paid");
    expect(paidOrder.notes).toContain("COD-REF-991");

    // Finance Officer RBAC still denied non-finance governance
    expect((await apiReq("/api/admin/settings", { method: "PATCH", token: finToken, body: { vatRate: 10 } }))?.status).toBe(403);

    // 6. Refund collected COD order + restore inventory (3 -> 5)
    const refRes = await apiReq("/api/admin/refunds", {
      method: "POST",
      token: finToken,
      body: { orderId: createdOrder.id, reason: "Customer return verified", restock: true },
    });
    expect(refRes?.status).toBe(200);
    const refundedOrder = ((await refRes?.json()) as { order: { paymentStatus: string; status: string } }).order;
    expect(refundedOrder.paymentStatus).toBe("refunded");
    expect(refundedOrder.status).toBe("refunded");
    expect(marketplaceEngine.products.get(prodId)?.stock).toBe(5);

    // 7. Second refund attempt on same order is blocked cleanly (409 already refunded) & unpaid COD cancel restores stock (5 -> 4 -> 5)
    expect((await apiReq("/api/admin/refunds", { method: "POST", token: finToken, body: { orderId: createdOrder.id, reason: "Dup" } }))?.status).toBe(409);

    const ord2Res = await apiReq("/api/orders", {
      method: "POST",
      token: buyerToken,
      body: {
        customerEmail: "cod.buyer@example.com",
        customerName: "Cod Buyer",
        items: [{ productId: prodId, quantity: 1 }],
        shippingAddress: { fullName: "Cod Buyer", street: "10 Sandton Dr", city: "Johannesburg", province: "Gauteng", postalCode: "2196", phone: "0821112233" },
        paymentMethod: "cod",
      },
    });
    const ord2Id = ((await ord2Res?.json()) as { order: { id: string } }).order.id;
    expect(marketplaceEngine.products.get(prodId)?.stock).toBe(4);
    const cancelRes = await apiReq(`/api/orders/${ord2Id}/cancel`, {
      method: "POST",
      token: buyerToken,
      body: { reason: "Changed mind before delivery" },
    });
    expect(cancelRes?.status).toBe(200);
    const cancelledOrd2 = ((await cancelRes?.json()) as { order: { status: string; paymentStatus: string } }).order;
    expect(cancelledOrd2.status).toBe("cancelled");
    expect(cancelledOrd2.paymentStatus).toBe("failed");
    expect(marketplaceEngine.products.get(prodId)?.stock).toBe(5);
  });

  it("10. Google OAuth session bridge security (buyer/seller roles, invalid/expired/revoked tokens, IDOR) & strict server-side COD-only enforcement", async () => {
    delete process.env.ALLOW_ONLINE_PAYMENT_RAILS;
    marketplaceEngine.resetForTests();

    const origSbUrl = process.env.SUPABASE_URL;
    const origViteSbUrl = process.env.VITE_SUPABASE_URL;
    const origSbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const origViteAnon = process.env.VITE_SUPABASE_ANON_KEY;
    const origFetch = globalThis.fetch;

    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.VITE_SUPABASE_URL = "https://mock-oauth.supabase.co";
    process.env.VITE_SUPABASE_ANON_KEY = "mock-anon-key";

    // Stub Supabase GoTrue /auth/v1/user server-side verification
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.startsWith("https://mock-oauth.supabase.co/auth/v1/user")) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        const auth = headers.get("Authorization") || "";
        if (auth === "Bearer sb-valid-buyer-jwt") {
          return new Response(
            JSON.stringify({
              id: "sb-oauth-buyer-1",
              email: "OAuth.Buyer@Example.com",
              email_confirmed_at: "2026-12-30T10:00:00Z",
              user_metadata: { given_name: "Thandi", family_name: "Dlamini" },
              app_metadata: { provider: "google" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (auth === "Bearer sb-valid-seller-jwt") {
          return new Response(
            JSON.stringify({
              id: "sb-oauth-seller-1",
              email: "oauth.seller@example.com",
              email_confirmed_at: "2026-12-30T10:00:00Z",
              user_metadata: { full_name: "Naledi Khumalo" },
              app_metadata: { provider: "google" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (auth === "Bearer sb-unverified-existing-jwt") {
          return new Response(
            JSON.stringify({
              id: "sb-different-id",
              email: "oauth.buyer@example.com",
              user_metadata: { name: "Attacker" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        // Expired or invalid tokens rejected upstream by Supabase Auth
        return new Response(JSON.stringify({ message: "invalid JWT: token is expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return origFetch(input, init);
    }) as typeof fetch;

    try {
      const rootLogin = await apiReq("/api/auth/admin/login", {
        method: "POST",
        body: { email: "support@frashioncart.co.za", password: process.env.ADMIN_ROOT_PASSWORD },
      });
      const rootToken = ((await rootLogin?.json()) as { token: string }).token;

      // 1. Missing, invalid, or expired OAuth tokens rejected 400 / 401
      expect((await apiReq("/api/auth/oauth", { method: "POST", body: {} }))?.status).toBe(400);
      expect(
        (await apiReq("/api/auth/oauth", { method: "POST", body: { accessToken: "expired-or-tampered-jwt" } }))?.status,
      ).toBe(401);

      // 2. Valid Google OAuth buyer exchange -> ignores client-spoofed role/id/permissions & issues fc_session
      const oauthBuyerRes = await apiReq("/api/auth/oauth", {
        method: "POST",
        body: {
          accessToken: "sb-valid-buyer-jwt",
          id: "spoofed-id",
          email: "spoofed@admin.com",
          role: "super_admin",
          permissions: ["*"],
        },
      });
      expect(oauthBuyerRes?.status).toBe(200);
      expect(oauthBuyerRes?.headers.get("set-cookie")).toContain("fc_session=");
      const oauthBuyerJson = (await oauthBuyerRes?.json()) as {
        token: string;
        user: { id: string; email: string; role: string };
      };
      expect(oauthBuyerJson.user.id).toBe("sb-oauth-buyer-1");
      expect(oauthBuyerJson.user.email).toBe("oauth.buyer@example.com");
      expect(oauthBuyerJson.user.role).toBe("customer");

      // Unverified OAuth claim for existing email rejected 403 (pre-hijack defense)
      const unverifiedRes = await apiReq("/api/auth/oauth", {
        method: "POST",
        body: { accessToken: "sb-unverified-existing-jwt" },
      });
      expect(unverifiedRes?.status).toBe(403);

      // 3. Google OAuth Seller flow: starts as customer pending onboarding -> Admin approves -> re-exchanges OAuth for seller fc_session
      const oauthSellerInit = await apiReq("/api/auth/oauth", {
        method: "POST",
        body: {
          accessToken: "sb-valid-seller-jwt",
          sellerIntent: true,
          brandName: "OAuth Silk Maison",
        },
      });
      expect(oauthSellerInit?.status).toBe(200);
      const sellerPreJson = (await oauthSellerInit?.json()) as {
        token: string;
        user: { id: string; role: string; sellerStatus: string };
      };
      expect(sellerPreJson.user.role).toBe("customer");
      expect(sellerPreJson.user.sellerStatus).toBe("pending");

      // Pending OAuth seller can submit onboarding dossier & gets denied product creation before approval
      const appSubmit = await apiReq("/api/seller-applications", {
        method: "POST",
        token: sellerPreJson.token,
        body: {
          sellerType: "boutique",
          country: "South Africa",
          status: "submitted",
          personalDetails: { fullName: "Naledi Khumalo" },
          businessDetails: { legalName: "OAuth Silk Pty" },
          storeDetails: { brandName: "OAuth Silk Maison" },
        },
      });
      expect(appSubmit?.status).toBe(201);
      expect(
        (await apiReq("/api/products", { method: "POST", token: sellerPreJson.token, body: { name: "Blocked", price: 500, stock: 1 } }))?.status,
      ).toBe(403);

      // Admin approves OAuth seller -> next OAuth bridge call resolves authoritative "seller" role!
      const approveRes = await apiReq(`/api/admin/sellers/${sellerPreJson.user.id}/approve`, {
        method: "POST",
        token: rootToken,
        body: { notes: "Approved OAuth seller" },
      });
      expect(approveRes?.status).toBe(200);

      const oauthSellerActive = await apiReq("/api/auth/oauth", {
        method: "POST",
        body: { accessToken: "sb-valid-seller-jwt" },
      });
      expect(oauthSellerActive?.status).toBe(200);
      const sellerActiveJson = (await oauthSellerActive?.json()) as {
        token: string;
        user: { id: string; role: string };
      };
      expect(sellerActiveJson.user.role).toBe("seller");

      // Approved OAuth seller creates published product (stock: 5)
      const createProd = await apiReq("/api/products", {
        method: "POST",
        token: sellerActiveJson.token,
        body: {
          name: "OAuth Velvet Skirt",
          brand: "OAuth Silk Maison",
          brandSlug: "oauth-silk-maison",
          price: 900,
          category: "Dresses",
          gender: "Women",
          sizes: ["M"],
          colors: [{ name: "Ruby", hex: "#9b111e" }],
          image: "/images/p1.jpg",
          stock: 5,
        },
      });
      expect(createProd?.status).toBe(201);
      const prodId = ((await createProd?.json()) as { product: { id: string } }).product.id;

      // Secondary seller cannot modify OAuth seller's product (403 ownership enforcement)
      const otherSeller = await createApprovedSeller("other.seller@example.com", "Other Atelier", rootToken);
      expect(
        (await apiReq(`/api/products/${prodId}`, { method: "PATCH", token: otherSeller.token, body: { price: 1 } }))?.status,
      ).toBe(403);

      // 4. STRICT SERVER-SIDE COD-ONLY ENFORCEMENT: reject all non-COD rails with 400 and untouched stock!
      for (const blockedMethod of ["payfast", "card", "yoco", "eft", "crypto"]) {
        const rejectRes = await apiReq("/api/orders", {
          method: "POST",
          token: oauthBuyerJson.token,
          body: {
            customerEmail: "oauth.buyer@example.com",
            customerName: "Thandi Dlamini",
            items: [{ productId: prodId, quantity: 1 }],
            shippingAddress: { fullName: "Thandi Dlamini", street: "12 Rosebank Ave", city: "Johannesburg", province: "Gauteng", postalCode: "2196", phone: "0824445566" },
            paymentMethod: blockedMethod,
          },
        });
        expect(rejectRes?.status).toBe(400);
      }
      expect(marketplaceEngine.products.get(prodId)?.stock).toBe(5);

      // Valid COD order succeeds (201, stock 5 -> 3)
      const codOrderRes = await apiReq("/api/orders", {
        method: "POST",
        token: oauthBuyerJson.token,
        body: {
          customerEmail: "oauth.buyer@example.com",
          customerName: "Thandi Dlamini",
          items: [{ productId: prodId, quantity: 2 }],
          shippingAddress: { fullName: "Thandi Dlamini", street: "12 Rosebank Ave", city: "Johannesburg", province: "Gauteng", postalCode: "2196", phone: "0824445566" },
          paymentMethod: "cod",
        },
      });
      expect(codOrderRes?.status).toBe(201);
      const codOrderId = ((await codOrderRes?.json()) as { order: { id: string } }).order.id;
      expect(marketplaceEngine.products.get(prodId)?.stock).toBe(3);

      // Buyer cross-user IDOR blocked & OAuth buyer can read own order
      expect(((await (await apiReq("/api/orders", { token: oauthBuyerJson.token }))?.json()) as { orders: Array<{ id: string }> }).orders.some((o) => o.id === codOrderId)).toBe(true);
      const otherBuyer = await registerAndLoginBuyer("other.buyer@example.com", "Other Buyer");
      expect((await apiReq(`/api/orders/${codOrderId}/status`, { token: otherBuyer.token }))?.status).toBe(403);
      expect((await apiReq("/api/admin/overview", { token: oauthBuyerJson.token }))?.status).toBe(403);

      // 5. Revoked OAuth fc_session token rejected immediately after logout
      await apiReq("/api/auth/logout", { method: "POST", token: oauthBuyerJson.token });
      expect((await apiReq("/api/orders", { token: oauthBuyerJson.token }))?.status).toBe(401);
      expect(((await (await apiReq("/api/auth/session", { token: oauthBuyerJson.token }))?.json()) as { authenticated: boolean }).authenticated).toBe(false);

      // 6. Suspended OAuth account cannot mint a new fc_session (403)
      await apiReq(`/api/admin/users/${oauthBuyerJson.user.id}/suspend`, { method: "POST", token: rootToken, body: { reason: "Security test" } });
      expect(
        (await apiReq("/api/auth/oauth", { method: "POST", body: { accessToken: "sb-valid-buyer-jwt" } }))?.status,
      ).toBe(403);
    } finally {
      globalThis.fetch = origFetch;
      if (origSbUrl !== undefined) process.env.SUPABASE_URL = origSbUrl;
      else delete process.env.SUPABASE_URL;
      if (origViteSbUrl !== undefined) process.env.VITE_SUPABASE_URL = origViteSbUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (origSbKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = origSbKey;
      else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (origViteAnon !== undefined) process.env.VITE_SUPABASE_ANON_KEY = origViteAnon;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
    }
  });

  it("13. Storefront deletion by Admin (appId) & Seller syncs Admin/Seller views, archives ordered products, and enforces RBAC", async () => {
    const admin = await loginRootAdmin();
    const financeRes = await apiReq("/api/auth/admin/login", {
      method: "POST",
      body: {
        email: "finance@frashioncart.co.za",
        password: process.env.ADMIN_FINANCE_PASSWORD || "Finance@2026",
      },
    });
    const financeToken = ((await financeRes?.json()) as { token: string }).token;

    // 1. Register seller user & submit application (getting app.id distinct from user.id)
    const reg = await registerAndLoginBuyer("store.delete.seller@example.com", "Nandi Dube", "10.0.13.1");
    const appRes = await apiReq("/api/seller-applications", {
      method: "POST",
      token: reg.token,
      body: {
        applicationNumber: "FC-DEL-001",
        sellerType: "individual",
        country: "South Africa",
        status: "submitted",
        personalDetails: { full_legal_name: "Nandi Dube", email: "store.delete.seller@example.com" },
        businessDetails: { legal_name: "Dube Couture" },
        storeDetails: { brand_name: "Dube Couture", store_name: "Dube Couture", city: "Cape Town" },
      },
    });
    expect(appRes?.status).toBe(201);
    const appId = ((await appRes?.json()) as { application: { id: string } }).application.id;

    // Approve seller
    const approveRes = await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}/approve`, {
      method: "POST",
      token: admin.token,
      body: { notes: "Approved for deletion lifecycle test" },
    });
    expect(approveRes?.status).toBe(200);

    // Re-login seller to get fresh seller session token
    const sellerLogin = await apiReq("/api/auth/login", {
      method: "POST",
      body: { email: "store.delete.seller@example.com", password: "BuyerPass!2026" },
    });
    expect(sellerLogin?.status).toBe(200);
    const sellerToken = ((await sellerLogin?.json()) as { token: string }).token;

    // Regression: Admin suspend & reactivate work when called with app.id
    expect(
      (await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}/suspend`, { method: "POST", token: admin.token, body: { reason: "Pause test" } }))?.status,
    ).toBe(200);
    expect(
      (await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}/reactivate`, { method: "POST", token: admin.token, body: { notes: "Resume test" } }))?.status,
    ).toBe(200);

    // Seller creates 2 products: one unordered (will be deleted), one ordered (must be archived for financial history)
    const p1Res = await apiReq("/api/products", {
      method: "POST",
      token: sellerToken,
      body: {
        name: "Unordered Linen Coat",
        price: 1200,
        category: "Outerwear",
        gender: "Women",
        sizes: ["M"],
        colors: [{ name: "Black", hex: "#000000" }],
        image: "/img1.jpg",
        stock: 4,
      },
    });
    const p2Res = await apiReq("/api/products", {
      method: "POST",
      token: sellerToken,
      body: {
        name: "Ordered Silk Dress",
        price: 1500,
        category: "Dresses",
        gender: "Women",
        sizes: ["S"],
        colors: [{ name: "Ivory", hex: "#fffff0" }],
        image: "/img2.jpg",
        stock: 3,
      },
    });
    expect(p1Res?.status).toBe(201);
    expect(p2Res?.status).toBe(201);
    const p1Id = ((await p1Res?.json()) as { product: { id: string } }).product.id;
    const p2Id = ((await p2Res?.json()) as { product: { id: string } }).product.id;

    // Buyer places order on p2
    const buyer = await registerAndLoginBuyer("store.delete.buyer@example.com", "Buyer One", "10.0.13.2");
    const ordRes = await apiReq("/api/orders", {
      method: "POST",
      token: buyer.token,
      body: {
        customerEmail: "store.delete.buyer@example.com",
        customerName: "Buyer One",
        items: [{ productId: p2Id, quantity: 1 }],
        shippingAddress: {
          fullName: "Buyer One",
          street: "10 Long St",
          city: "Cape Town",
          province: "Western Cape",
          postalCode: "8001",
          phone: "0821112222",
        },
        paymentMethod: "cod",
      },
    });
    expect(ordRes?.status).toBe(201);

    // RBAC checks: unauth -> 401, buyer -> 403, finance -> 403
    expect((await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}`, { method: "DELETE" }))?.status).toBe(401);
    expect((await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}`, { method: "DELETE", token: buyer.token }))?.status).toBe(403);
    expect((await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}`, { method: "DELETE", token: financeToken }))?.status).toBe(403);

    // Root Admin deletes storefront by appId
    const delRes = await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}`, {
      method: "DELETE",
      token: admin.token,
    });
    expect(delRes?.status).toBe(200);
    const delJson = (await delRes?.json()) as {
      ok: boolean;
      deletedUserId: string;
      deletedApplicationIds: string[];
      affectedProducts: number;
      archivedProducts: number;
    };
    expect(delJson.ok).toBe(true);
    expect(delJson.deletedUserId).toBe(reg.user.id);
    expect(delJson.deletedApplicationIds).toContain(appId);
    expect(delJson.affectedProducts).toBe(2);
    expect(delJson.archivedProducts).toBe(1);

    // Both Admin & Seller see 0 seller applications for this store
    const adminApps = ((await (await apiReq("/api/seller-applications", { token: admin.token }))?.json()) as {
      applications: Array<{ id: string }>;
    }).applications;
    expect(adminApps.some((a) => a.id === appId)).toBe(false);

    const sellerApps = ((await (await apiReq("/api/seller-applications", { token: sellerToken }))?.json()) as {
      applications: Array<{ id: string }>;
    }).applications;
    expect(sellerApps.length).toBe(0);

    // Seller's session immediately reflects customer role & cleared store state
    const sessJson = (await (await apiReq("/api/auth/session", { token: sellerToken }))?.json()) as {
      user: { role: string; sellerStatus: string | null; brandName: string | null };
    };
    expect(sessJson.user.role).toBe("customer");
    expect(sessJson.user.sellerStatus).toBeNull();
    expect(sessJson.user.brandName).toBeNull();

    // Unordered product deleted; ordered product archived (moderationStatus=rejected, stock=0), NOT public
    expect(marketplaceEngine.products.has(p1Id)).toBe(false);
    expect(marketplaceEngine.products.get(p2Id)?.moderationStatus).toBe("rejected");
    expect(marketplaceEngine.products.get(p2Id)?.stock).toBe(0);
    const publicProds = ((await (await apiReq("/api/products"))?.json()) as {
      products: Array<{ id: string }>;
    }).products;
    expect(publicProds.some((p) => p.id === p1Id || p.id === p2Id)).toBe(false);

    // Seller blocked from creating new products after storefront deletion
    expect(
      (
        await apiReq("/api/products", {
          method: "POST",
          token: sellerToken,
          body: {
            name: "Ghost Shirt",
            price: 500,
            category: "Tops",
            gender: "Women",
            sizes: ["S"],
            colors: [],
            image: "/g.jpg",
            stock: 1,
          },
        })
      )?.status,
    ).toBe(403);

    // Audit log recorded
    const audits = ((await (await apiReq("/api/admin/audit-logs", { token: admin.token }))?.json()) as {
      auditLogs: Array<{ action: string; targetId?: string }>;
    }).auditLogs;
    expect(audits.some((a) => a.action === "STOREFRONT_DELETED" && a.targetId === reg.user.id)).toBe(true);

    // Seller self-service DELETE /api/seller/storefront lifecycle
    const selfAppRes = await apiReq("/api/seller-applications", {
      method: "POST",
      token: sellerToken,
      body: {
        applicationNumber: "FC-DEL-002",
        sellerType: "individual",
        country: "South Africa",
        status: "submitted",
        personalDetails: { full_legal_name: "Nandi Dube" },
        businessDetails: {},
        storeDetails: { brand_name: "Nandi Reopened" },
      },
    });
    expect(selfAppRes?.status).toBe(201);
    const selfDel = await apiReq("/api/seller/storefront", {
      method: "DELETE",
      token: sellerToken,
    });
    expect(selfDel?.status).toBe(200);
    const afterSelfApps = ((await (await apiReq("/api/seller-applications", { token: sellerToken }))?.json()) as {
      applications: Array<{ id: string }>;
    }).applications;
    expect(afterSelfApps.length).toBe(0);
  });

  it("14. Approved shopper-opened storefront appears on /api/brands & /api/brands/:slug (0 PII), plus shopper /api/returns & Finance refund/password precedence", async () => {
    const prevFinPw = process.env.ADMIN_FINANCE_PASSWORD;
    process.env.ADMIN_FINANCE_PASSWORD = "CustomFinanceSecret!2027";
    marketplaceEngine.resetForTests();

    try {
      // Simulate stale DB admin-finance password hash overwritten during seedAdmins + DB user hydration check
      const financeLogin = await apiReq("/api/auth/admin/login", {
        method: "POST",
        ip: "10.0.14.1",
        body: { email: "finance@frashioncart.co.za", password: "CustomFinanceSecret!2027" },
      });
      expect(financeLogin?.status).toBe(200);
      const financeToken = ((await financeLogin?.json()) as { token: string }).token;

      const root = await loginRootAdmin();

      // Registered shopper opens a store via onboarding without pre-existing brandName
      const shopper = await registerAndLoginBuyer("shopper.store@example.com", "Zanele Khumalo", "10.0.14.2");
      const appRes = await apiReq("/api/seller-applications", {
        method: "POST",
        token: shopper.token,
        body: {
          sellerType: "individual",
          country: "South Africa",
          status: "submitted",
          personalDetails: {
            full_legal_name: "Zanele Khumalo",
            email: "shopper.store@example.com",
            city: "Johannesburg",
            id_number: "9001015009087",
          },
          businessDetails: { registration_number: "2027/123456/07" },
          storeDetails: {
            store_name: "Khumalo Silk House",
            tagline: "Handwoven Johannesburg silhouettes",
          },
        },
      });
      expect(appRes?.status).toBe(201);
      const appId = ((await appRes?.json()) as { application: { id: string } }).application.id;

      // Before approval -> MUST NOT be publicly listed on /api/brands
      const brandsBefore = ((await (await apiReq("/api/brands"))?.json()) as {
        brands: Array<{ name: string }>;
      }).brands;
      expect(brandsBefore.some((b) => b.name === "Khumalo Silk House")).toBe(false);

      // Admin approves -> store name propagated onto seller & immediately visible on /api/brands and /api/brands/:slug even with 0 products
      const approveRes = await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}/approve`, {
        method: "POST",
        token: root.token,
        body: { notes: "Approved" },
      });
      expect(approveRes?.status).toBe(200);

      const brandsAfter = ((await (await apiReq("/api/brands"))?.json()) as {
        brands: Array<{ slug: string; name: string; location: string; email?: string }>;
      }).brands;
      const khumalo = brandsAfter.find((b) => b.name === "Khumalo Silk House");
      expect(khumalo).toBeDefined();
      expect(khumalo?.slug).toBe("khumalo-silk-house");
      expect(khumalo?.location).toContain("Johannesburg");
      expect(JSON.stringify(khumalo)).not.toContain("9001015009087");
      expect(JSON.stringify(khumalo)).not.toContain("shopper.store@example.com");

      const brandDetailRes = await apiReq("/api/brands/khumalo-silk-house");
      expect(brandDetailRes?.status).toBe(200);
      const brandDetail = (await brandDetailRes?.json()) as { brand: { name: string }; products: unknown[] };
      expect(brandDetail.brand.name).toBe("Khumalo Silk House");
      expect(Array.isArray(brandDetail.products)).toBe(true);

      // Seller logs in, creates a product, another buyer places COD order, Finance marks collected, buyer requests return via /api/returns, Finance refunds & restocks
      const sellerLogin = await apiReq("/api/auth/login", {
        method: "POST",
        body: { email: "shopper.store@example.com", password: "BuyerPass!2026" },
      });
      const sellerToken = ((await sellerLogin?.json()) as { token: string }).token;
      const pRes = await apiReq("/api/products", {
        method: "POST",
        token: sellerToken,
        body: {
          name: "Johannesburg Organza Dress",
          price: 2200,
          category: "Dresses",
          gender: "Women",
          sizes: ["M"],
          colors: [{ name: "Gold", hex: "#d4af37" }],
          image: "/assets/p1.jpg",
          stock: 3,
        },
      });
      const prodId = ((await pRes?.json()) as { product: { id: string } }).product.id;

      const buyer2 = await registerAndLoginBuyer("return.buyer@example.com", "Palesa Ndlovu", "10.0.14.3");
      const ordRes = await apiReq("/api/orders", {
        method: "POST",
        token: buyer2.token,
        body: {
          customerEmail: "return.buyer@example.com",
          customerName: "Palesa Ndlovu",
          items: [{ productId: prodId, quantity: 1 }],
          shippingAddress: {
            fullName: "Palesa Ndlovu",
            street: "22 Rivonia Rd",
            city: "Sandton",
            province: "Gauteng",
            postalCode: "2196",
            phone: "0829998877",
          },
          paymentMethod: "cod",
        },
      });
      const ord = ((await ordRes?.json()) as { order: { id: string; items: Array<{ id: string }> } }).order;
      expect(marketplaceEngine.products.get(prodId)?.stock).toBe(2);

      // Finance confirms cash collection
      expect(
        (
          await apiReq(`/api/admin/orders/${ord.id}/cod-collected`, {
            method: "POST",
            token: financeToken,
            body: { receiptNumber: "FIN-REC-14" },
          })
        )?.status,
      ).toBe(200);

      // Buyer submits return request via POST /api/returns
      const retRes = await apiReq("/api/returns", {
        method: "POST",
        token: buyer2.token,
        body: { orderId: ord.id, itemId: ord.items[0].id, reason: "Wrong size" },
      });
      expect(retRes?.status).toBe(201);
      const retId = ((await retRes?.json()) as { returnRequest: { id: string } }).returnRequest.id;

      // Buyer sees own return; another buyer does NOT
      const myReturns = ((await (await apiReq("/api/returns", { token: buyer2.token }))?.json()) as {
        returns: Array<{ id: string }>;
      }).returns;
      expect(myReturns.some((r) => r.id === retId)).toBe(true);
      const otherReturns = ((await (await apiReq("/api/returns", { token: shopper.token }))?.json()) as {
        returns: Array<{ id: string }>;
      }).returns;
      expect(otherReturns.some((r) => r.id === retId)).toBe(false);

      // Finance refunds via POST /api/admin/refunds -> order refunded & stock restored 2 -> 3
      const refRes = await apiReq("/api/admin/refunds", {
        method: "POST",
        token: financeToken,
        body: { orderId: ord.id, returnId: retId, reason: "Approved return settlement", restock: true },
      });
      expect(refRes?.status).toBe(200);
      expect(marketplaceEngine.products.get(prodId)?.stock).toBe(3);

      // Suspend store -> disappears from /api/brands immediately
      expect(
        (await apiReq(`/api/admin/sellers/${encodeURIComponent(appId)}/suspend`, { method: "POST", token: root.token, body: { reason: "Pause" } }))?.status,
      ).toBe(200);
      const brandsAfterSuspend = ((await (await apiReq("/api/brands"))?.json()) as {
        brands: Array<{ name: string }>;
      }).brands;
      expect(brandsAfterSuspend.some((b) => b.name === "Khumalo Silk House")).toBe(false);
    } finally {
      if (prevFinPw === undefined) delete process.env.ADMIN_FINANCE_PASSWORD;
      else process.env.ADMIN_FINANCE_PASSWORD = prevFinPw;
    }
  });
});
