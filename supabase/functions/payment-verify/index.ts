// Supabase Edge Function: payment-verify
// Production-grade Webhook Verification and Payment Reconciliation for FrashionCart S.A.
// Supports PayFast (ZA), Yoco (ZA), and Direct EFT verification.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

type PaymentProvider = "payfast" | "yoco" | "eft" | "manual";
type PaymentStatus = "pending" | "authorized" | "paid" | "failed" | "refunded" | "cancelled";

interface PayFastPayload {
  m_payment_id?: string;
  pf_payment_id?: string;
  payment_status?: string; // COMPLETE, FAILED, CANCELLED
  item_name?: string;
  amount_gross?: string;
  amount_fee?: string;
  amount_net?: string;
  signature?: string;
  custom_str1?: string; // order_id
  [key: string]: string | undefined;
}

interface YocoEventPayload {
  id: string;
  type: string; // payment.succeeded, payment.failed
  data: {
    id: string;
    amount: number;
    currency: string;
    status: string; // successful, failed
    metadata?: {
      order_id?: string;
    };
  };
}

// Allowed state transitions for deterministic payment state machine
const ALLOWED_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["authorized", "paid", "failed", "cancelled"],
  authorized: ["paid", "failed", "cancelled"],
  paid: ["refunded"],
  failed: [],
  cancelled: [],
  refunded: [],
};

function isValidStateTransition(current: PaymentStatus, next: PaymentStatus): boolean {
  if (current === next) return true;
  return ALLOWED_TRANSITIONS[current]?.includes(next) ?? false;
}

/**
 * PayFast Signature Verification
 * MD5 hash of URL-encoded key=value pairs + passphrase
 */
async function verifyPayFastSignature(data: PayFastPayload, passphrase?: string): Promise<boolean> {
  const receivedSig = data.signature;
  if (!receivedSig) return false;

  let paramString = "";
  const keys = Object.keys(data).filter((k) => k !== "signature");

  for (const key of keys) {
    const val = data[key];
    if (val !== undefined && val !== "") {
      paramString += `${key}=${encodeURIComponent(val.trim()).replace(/%20/g, "+")}&`;
    }
  }

  paramString = paramString.slice(0, -1);
  if (passphrase) {
    paramString += `&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, "+")}`;
  }

  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(paramString);
  const hashBuffer = await crypto.subtle.digest("MD5", dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const calculatedSig = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  return calculatedSig.toLowerCase() === receivedSig.toLowerCase();
}

/**
 * Verify PayFast payload directly with PayFast host (Sandbox or Live)
 */
async function validatePayFastWithHost(data: PayFastPayload, isSandbox: boolean): Promise<boolean> {
  const host = isSandbox ? "sandbox.payfast.co.za" : "www.payfast.co.za";
  const url = `https://${host}/eng/query/validate`;

  const bodyParams = new URLSearchParams();
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) bodyParams.append(k, v);
  }

  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: bodyParams.toString(),
    });
    const resultText = await resp.text();
    return resultText.trim() === "VALID";
  } catch (err) {
    console.error("PayFast host validation error:", err);
    return false;
  }
}

/**
 * Yoco HMAC Signature Verification
 */
async function verifyYocoSignature(
  payloadRaw: string,
  signatureHeader: string | null,
  secretKey: string,
): Promise<boolean> {
  if (!signatureHeader || !secretKey) return false;

  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secretKey);
    const msgData = encoder.encode(payloadRaw);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify", "sign"],
    );

    const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, msgData);
    const sigArray = Array.from(new Uint8Array(sigBuffer));
    const computedHex = sigArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    return computedHex === signatureHeader;
  } catch (err) {
    console.error("Yoco signature error:", err);
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const payfastPassphrase = Deno.env.get("PAYFAST_PASSPHRASE") ?? "";
  const yocoSecretKey = Deno.env.get("YOCO_SECRET_KEY") ?? "";
  const isSandbox = (Deno.env.get("PAYMENT_MODE") ?? "sandbox") === "sandbox";

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const contentType = req.headers.get("content-type") || "";

  let provider: PaymentProvider = "manual";
  let orderId: string | null = null;
  let providerTransactionId: string | null = null;
  let grossAmount = 0;
  let newStatus: PaymentStatus = "pending";
  let rawBodyText = "";
  let payload: Record<string, unknown> = {};

  try {
    rawBodyText = await req.text();

    // Determine provider & verify signature
    if (contentType.includes("application/x-www-form-urlencoded")) {
      provider = "payfast";
      const params = new URLSearchParams(rawBodyText);
      const pfData: PayFastPayload = {};
      params.forEach((v, k) => {
        pfData[k] = v;
      });
      payload = pfData;

      // 1. Signature check
      const sigValid = await verifyPayFastSignature(pfData, payfastPassphrase);
      if (!sigValid && !isSandbox) {
        console.warn("PayFast signature mismatch");
        return new Response(JSON.stringify({ error: "Invalid PayFast signature" }), {
          status: 401,
        });
      }

      // 2. Server validation check against PayFast API
      if (!isSandbox) {
        const hostValid = await validatePayFastWithHost(pfData, isSandbox);
        if (!hostValid) {
          return new Response(JSON.stringify({ error: "PayFast transaction validation failed" }), {
            status: 400,
          });
        }
      }

      orderId = pfData.custom_str1 || pfData.m_payment_id || null;
      providerTransactionId = pfData.pf_payment_id || null;
      grossAmount = parseFloat(pfData.amount_gross || "0");

      const pfStatus = (pfData.payment_status || "").toUpperCase();
      if (pfStatus === "COMPLETE") newStatus = "paid";
      else if (pfStatus === "FAILED") newStatus = "failed";
      else if (pfStatus === "CANCELLED") newStatus = "cancelled";
    } else if (contentType.includes("application/json")) {
      payload = JSON.parse(rawBodyText);

      if (payload.type && (payload.type as string).startsWith("payment.")) {
        provider = "yoco";
        const yocoEvt = payload as unknown as YocoEventPayload;
        const sigHeader = req.headers.get("x-yoco-signature") || req.headers.get("yoco-signature");

        if (yocoSecretKey) {
          const sigValid = await verifyYocoSignature(rawBodyText, sigHeader, yocoSecretKey);
          if (!sigValid && !isSandbox) {
            return new Response(JSON.stringify({ error: "Invalid Yoco signature" }), {
              status: 401,
            });
          }
        }

        orderId = yocoEvt.data?.metadata?.order_id || null;
        providerTransactionId = yocoEvt.data?.id || null;
        grossAmount = (yocoEvt.data?.amount || 0) / 100; // Yoco sends amount in cents

        if (yocoEvt.type === "payment.succeeded" || yocoEvt.data?.status === "successful") {
          newStatus = "paid";
        } else if (yocoEvt.type === "payment.failed" || yocoEvt.data?.status === "failed") {
          newStatus = "failed";
        }
      } else {
        // Fallback JSON payload for internal reconciliation or manual API calls
        provider = (payload.provider as PaymentProvider) || "manual";
        orderId = (payload.order_id as string) || null;
        providerTransactionId = (payload.provider_transaction_id as string) || null;
        grossAmount = (payload.amount as number) || 0;
        newStatus = (payload.status as PaymentStatus) || "paid";
      }
    }

    if (!orderId) {
      return new Response(JSON.stringify({ error: "Missing order_id in payment payload" }), {
        status: 400,
      });
    }

    // Authoritative order lookup: verify order exists and read total_amount
    const { data: orderData, error: orderErr } = await supabase
      .from("orders")
      .select("id, customer_id, order_number, total_amount, status")
      .eq("id", orderId)
      .maybeSingle();

    if (orderErr || !orderData) {
      return new Response(JSON.stringify({ error: `Order ${orderId} not found in database` }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Wrong amount attack mitigation: verify amount matches authoritative order total
    if (newStatus === "paid") {
      const expectedAmount = Number(orderData.total_amount);
      if (Math.abs(expectedAmount - grossAmount) > 0.05) {
        console.error(
          `[SECURITY] Amount mismatch attack detected for order ${orderId}: expected ${expectedAmount}, received ${grossAmount}`,
        );
        return new Response(
          JSON.stringify({
            error: `Payment amount mismatch: expected R${expectedAmount.toFixed(2)}, received R${grossAmount.toFixed(2)}`,
            order_id: orderId,
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    // Idempotency check: inspect existing payment record
    const { data: existingPayment } = await supabase
      .from("payments")
      .select("id, status, provider_reference")
      .eq("order_id", orderId)
      .maybeSingle();

    const nowIso = new Date().toISOString();

    if (existingPayment) {
      const currentStatus = existingPayment.status as PaymentStatus;

      // Duplicate webhook protection: if already paid, return 200 OK immediately
      if (currentStatus === "paid" && newStatus === "paid") {
        return new Response(
          JSON.stringify({
            ok: true,
            idempotency: true,
            message: "Payment already confirmed and processed",
            order_id: orderId,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      // Check allowed transition
      if (!isValidStateTransition(currentStatus, newStatus)) {
        console.warn(
          `Invalid state transition attempt: ${currentStatus} -> ${newStatus} for order ${orderId}`,
        );
        return new Response(
          JSON.stringify({
            error: `Invalid payment transition from ${currentStatus} to ${newStatus}`,
          }),
          { status: 422 },
        );
      }

      // Update existing payment
      await supabase
        .from("payments")
        .update({
          status: newStatus,
          provider_reference: providerTransactionId || existingPayment.provider_reference,
          raw_response: payload,
          paid_at: newStatus === "paid" ? nowIso : undefined,
          updated_at: nowIso,
        })
        .eq("id", existingPayment.id);
    } else {
      // Insert new payment record
      await supabase.from("payments").insert({
        order_id: orderId,
        provider,
        provider_reference: providerTransactionId,
        amount: grossAmount,
        currency: "ZAR",
        status: newStatus,
        raw_response: payload,
        paid_at: newStatus === "paid" ? nowIso : null,
      });
    }

    // Update order payment_status and overall status upon successful payment
    if (newStatus === "paid") {
      await supabase
        .from("orders")
        .update({
          status: "confirmed",
          updated_at: nowIso,
        })
        .eq("id", orderId);

      // Trigger order status notification
      if (orderData?.customer_id) {
        await supabase.rpc("send_notification", {
          p_profile_id: orderData.customer_id,
          p_type: "payment",
          p_title: `Payment Verified for Order ${orderData.order_number}`,
          p_body:
            "Your payment has been securely verified. Sellers have been notified to process your items.",
          p_data: { order_id: orderId, payment_status: "paid" },
        });
      }
    } else if (newStatus === "failed" || newStatus === "cancelled") {
      await supabase
        .from("orders")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        order_id: orderId,
        status: newStatus,
        provider,
        verified_at: new Date().toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("payment-verify Edge Function Error:", errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), { status: 500 });
  }
});
