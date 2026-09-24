/**
 * PayFast (South Africa) Integration Module
 * Handles parameter encoding, MD5 signature calculation, and host query validation.
 */

export interface PayFastPayload {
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

export async function verifyPayFastSignature(
  data: PayFastPayload,
  passphrase?: string,
): Promise<boolean> {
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

export async function validatePayFastWithHost(
  data: PayFastPayload,
  isSandbox: boolean,
): Promise<boolean> {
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
