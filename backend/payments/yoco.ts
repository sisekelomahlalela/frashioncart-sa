/**
 * Yoco (South Africa) Integration Module
 * Handles HMAC-SHA256 signature verification and webhook payload processing.
 */

export interface YocoEventPayload {
  id: string;
  type: string; // payment.succeeded, payment.failed
  data: {
    id: string;
    amount: number; // in cents
    currency: string;
    status: string; // successful, failed
    metadata?: {
      order_id?: string;
    };
  };
}

export interface YocoCheckoutResult {
  id: string;
  redirectUrl: string;
  status: string;
}

/**
 * Initiates a Yoco Checkout API v2 session using authoritative server amount (in ZAR -> cents).
 * Fails closed (503) if YOCO_SECRET_KEY is not configured.
 */
export async function createYocoCheckout(params: {
  orderId: string;
  orderNumber: string;
  amountZar: number;
  successUrl: string;
  cancelUrl: string;
  failureUrl?: string;
}): Promise<
  | { ok: true; data: YocoCheckoutResult }
  | { ok: false; status: number; error: string }
> {
  const secretKey = (process.env.YOCO_SECRET_KEY || "").trim();
  if (!secretKey) {
    return {
      ok: false,
      status: 503,
      error: "YOCO_SECRET_KEY server environment variable is not configured.",
    };
  }

  const amountCents = Math.round(params.amountZar * 100);
  if (!Number.isFinite(amountCents) || amountCents < 100) {
    return { ok: false, status: 400, error: "Invalid Yoco checkout amount." };
  }

  try {
    const resp = await fetch("https://payments.yoco.com/api/checkouts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountCents,
        currency: "ZAR",
        successUrl: params.successUrl,
        cancelUrl: params.cancelUrl,
        failureUrl: params.failureUrl || params.cancelUrl,
        externalId: params.orderNumber,
        metadata: {
          order_id: params.orderId,
          order_number: params.orderNumber,
        },
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      id?: string;
      redirectUrl?: string;
      status?: string;
      displayMessage?: string;
      message?: string;
    };

    if (!resp.ok || !data.id || !data.redirectUrl) {
      return {
        ok: false,
        status: resp.status >= 400 ? resp.status : 502,
        error: data.displayMessage || data.message || "Failed to initialize Yoco checkout session.",
      };
    }

    return {
      ok: true,
      data: {
        id: data.id,
        redirectUrl: data.redirectUrl,
        status: data.status || "created",
      },
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "Could not reach Yoco Payments API.",
    };
  }
}

export async function verifyYocoSignature(
  payloadRaw: string,
  signatureHeader: string | null,
  secretKey: string,
  webhookHeaders?: { id?: string | null; timestamp?: string | null },
): Promise<boolean> {
  if (!signatureHeader || !secretKey) return false;

  try {
    const encoder = new TextEncoder();

    // Support both raw hex HMAC-SHA256 and Yoco Svix-style v1,<base64> webhook signatures
    if (signatureHeader.includes("v1,") && webhookHeaders?.id && webhookHeaders?.timestamp) {
      const cleanSecret = secretKey.startsWith("whsec_") ? secretKey.slice(6) : secretKey;
      const secretBytes = Uint8Array.from(atob(cleanSecret), (c) => c.charCodeAt(0));
      const signedContent = `${webhookHeaders.id}.${webhookHeaders.timestamp}.${payloadRaw}`;
      const cryptoKey = await crypto.subtle.importKey(
        "raw",
        secretBytes,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(signedContent));
      const expectedB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
      return signatureHeader.split(" ").some((part) => {
        const [, sig] = part.split(",");
        return sig === expectedB64;
      });
    }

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
