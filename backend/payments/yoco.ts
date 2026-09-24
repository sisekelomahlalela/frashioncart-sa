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

export async function verifyYocoSignature(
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
