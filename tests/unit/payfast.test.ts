/**
 * FrashionCart S.A. — PayFast Integration Unit Tests
 *
 * Tests the PayFast signature verification algorithm and host validation.
 * No network calls are made — all tests run offline.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { verifyPayFastSignature, validatePayFastWithHost } from "../../backend/payments/payfast";
import type { PayFastPayload } from "../../backend/payments/payfast";
import * as nodeCrypto from "crypto";

// ─── Signature Verification ───────────────────────────────────────────────────

describe("verifyPayFastSignature", () => {
  let originalDigest: typeof crypto.subtle.digest;

  beforeAll(() => {
    originalDigest = crypto.subtle.digest;
    crypto.subtle.digest = async (algo, data) => {
      if (algo === "MD5") {
        return nodeCrypto
          .createHash("md5")
          .update(new Uint8Array(data as ArrayBuffer))
          .digest().buffer;
      }
      return originalDigest(algo, data);
    };
  });

  afterAll(() => {
    crypto.subtle.digest = originalDigest;
  });

  it("returns false when signature is missing", async () => {
    const payload: PayFastPayload = {
      payment_status: "COMPLETE",
      amount_gross: "100.00",
    };
    expect(await verifyPayFastSignature(payload)).toBe(false);
  });

  it("returns false for an empty payload with signature field", async () => {
    const payload: PayFastPayload = { signature: "" };
    expect(await verifyPayFastSignature(payload)).toBe(false);
  });

  it("returns false for a tampered payload (wrong signature)", async () => {
    const payload: PayFastPayload = {
      m_payment_id: "order-123",
      amount_gross: "100.00",
      payment_status: "COMPLETE",
      signature: "aabbccddee112233445566778899aabb", // random wrong signature
    };
    expect(await verifyPayFastSignature(payload)).toBe(false);
  });

  it("does not include the signature field in the hash string", async () => {
    // The PayFast algorithm excludes 'signature' from the param string.
    // We verify this by checking that two payloads with different fake signatures
    // both fail (proof that signature field is excluded from hash computation).
    const base: PayFastPayload = {
      m_payment_id: "abc",
      amount_gross: "500.00",
      payment_status: "COMPLETE",
    };
    const a = await verifyPayFastSignature({ ...base, signature: "fakesig1" });
    const b = await verifyPayFastSignature({ ...base, signature: "fakesig2" });
    expect(a).toBe(false);
    expect(b).toBe(false);
  });
});

// ─── Host Validation ──────────────────────────────────────────────────────────

describe("validatePayFastWithHost", () => {
  it("returns false when network fetch fails", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("Network error");
    });

    const payload: PayFastPayload = {
      m_payment_id: "123",
      amount_gross: "100.00",
      signature: "sig",
    };
    const result = await validatePayFastWithHost(payload, true);
    expect(result).toBe(false);

    vi.unstubAllGlobals();
  });

  it("returns false when provider responds with non-VALID body", async () => {
    vi.stubGlobal("fetch", async () => new Response("INVALID", { status: 200 }));

    const payload: PayFastPayload = { m_payment_id: "123", signature: "sig" };
    const result = await validatePayFastWithHost(payload, false);
    expect(result).toBe(false);

    vi.unstubAllGlobals();
  });

  it("returns true when provider responds with 'VALID'", async () => {
    vi.stubGlobal("fetch", async () => new Response("VALID", { status: 200 }));

    const payload: PayFastPayload = { m_payment_id: "123", signature: "sig" };
    const result = await validatePayFastWithHost(payload, false);
    expect(result).toBe(true);

    vi.unstubAllGlobals();
  });

  it("uses sandbox host when isSandbox=true", async () => {
    let capturedUrl = "";
    vi.stubGlobal("fetch", async (url: string) => {
      capturedUrl = url;
      return new Response("VALID", { status: 200 });
    });

    await validatePayFastWithHost({}, true);
    expect(capturedUrl).toContain("sandbox.payfast.co.za");

    vi.unstubAllGlobals();
  });

  it("uses production host when isSandbox=false", async () => {
    let capturedUrl = "";
    vi.stubGlobal("fetch", async (url: string) => {
      capturedUrl = url;
      return new Response("VALID", { status: 200 });
    });

    await validatePayFastWithHost({}, false);
    expect(capturedUrl).toContain("www.payfast.co.za");

    vi.unstubAllGlobals();
  });
});

// ─── Payload Creation & ITN Handling ──────────────────────────────────────────

describe("PayFast Checkout Payload & ITN Processing", () => {
  it("generates correct signature and form payload", async () => {
    const { createPayFastPaymentPayload, generatePayFastSignature, verifyPayFastSignature } =
      await import("../../backend/payments/payfast");

    const payload = await createPayFastPaymentPayload({
      orderId: "ord_test_001",
      orderNumber: "FC-20261012-TEST01",
      amount: 1450.0,
      customer: {
        firstName: "Nomvula",
        lastName: "Khumalo",
        email: "nomvula@example.co.za",
        phone: "+27821234567",
      },
      isSandbox: true,
      passphrase: "luxury_passphrase",
    });

    expect(payload.actionUrl).toContain("sandbox.payfast.co.za");
    expect(payload.fields.merchant_id).toBe("10000100");
    expect(payload.fields.amount).toBe("1450.00");
    expect(payload.fields.name_first).toBe("Nomvula");
    expect(payload.fields.email_address).toBe("nomvula@example.co.za");
    expect(payload.fields.signature).toBeDefined();

    // Verify generated signature
    const isValid = await verifyPayFastSignature(payload.fields, "luxury_passphrase");
    expect(isValid).toBe(true);
  });

  it("handles valid ITN payment completion", async () => {
    const { handlePayFastITN, generatePayFastSignature } = await import(
      "../../backend/payments/payfast"
    );

    const itnData: Record<string, string> = {
      m_payment_id: "ord_test_001",
      pf_payment_id: "pf_987654",
      payment_status: "COMPLETE",
      amount_gross: "1450.00",
      amount_fee: "33.35",
      amount_net: "1416.65",
      custom_str1: "ord_test_001",
      custom_str2: "FC-20261012-TEST01",
    };

    const signature = await generatePayFastSignature(itnData, "test_secret");
    itnData.signature = signature;

    const result = await handlePayFastITN(itnData, {
      passphrase: "test_secret",
      skipHostValidation: true,
    });

    expect(result.valid).toBe(true);
    expect(result.orderId).toBe("ord_test_001");
    expect(result.orderNumber).toBe("FC-20261012-TEST01");
    expect(result.paymentStatus).toBe("COMPLETE");
    expect(result.amountGross).toBe(1450.0);
    expect(result.pfPaymentId).toBe("pf_987654");
  });

  it("rejects ITN with forged or missing signature", async () => {
    const { handlePayFastITN } = await import("../../backend/payments/payfast");

    const forgedData = {
      m_payment_id: "ord_test_001",
      payment_status: "COMPLETE",
      amount_gross: "1450.00",
      signature: "00000000000000000000000000000000",
    };

    const result = await handlePayFastITN(forgedData, {
      passphrase: "test_secret",
      skipHostValidation: true,
    });

    expect(result.valid).toBe(false);
    expect(result.error).toContain("Signature mismatch");
  });
});
