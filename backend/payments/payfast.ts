/**
 * PayFast (South Africa) Integration Module
 * Handles parameter encoding, MD5 signature calculation, host query validation,
 * and Instant Transaction Notification (ITN) webhook processing.
 */

export interface PayFastPayload {
  m_payment_id?: string;
  pf_payment_id?: string;
  payment_status?: string; // COMPLETE, FAILED, CANCELLED
  item_name?: string;
  item_description?: string;
  amount_gross?: string;
  amount_fee?: string;
  amount_net?: string;
  signature?: string;
  custom_str1?: string; // order_id or order_number
  custom_str2?: string;
  custom_str3?: string;
  custom_str4?: string;
  custom_str5?: string;
  name_first?: string;
  name_last?: string;
  email_address?: string;
  cell_number?: string;
  [key: string]: string | undefined;
}

export interface PayFastOrderConfig {
  orderId: string;
  orderNumber: string;
  amount: number;
  itemDescription?: string;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  returnUrl?: string;
  cancelUrl?: string;
  notifyUrl?: string;
  isSandbox?: boolean;
  merchantId?: string;
  merchantKey?: string;
  passphrase?: string;
}

export interface PayFastCheckoutData {
  actionUrl: string;
  fields: Record<string, string>;
}

export interface PayFastITNResult {
  valid: boolean;
  orderId?: string;
  orderNumber?: string;
  paymentStatus: "COMPLETE" | "FAILED" | "CANCELLED" | "UNKNOWN";
  amountGross: number;
  pfPaymentId?: string;
  error?: string;
}

// Default PayFast Sandbox Credentials
export const PAYFAST_SANDBOX_MERCHANT_ID = "10000100";
export const PAYFAST_SANDBOX_MERCHANT_KEY = "46f0cd694581a";
export const PAYFAST_SANDBOX_URL = "https://sandbox.payfast.co.za/eng/process";
export const PAYFAST_LIVE_URL = "https://www.payfast.co.za/eng/process";

/**
 * Pure JavaScript MD5 Implementation (RFC 1321)
 * Guarantees cryptographic hashing in any runtime (Node.js, Browser, Edge/Workers)
 * without relying on WebCrypto Subtle MD5 support.
 */
function safeAdd(x: number, y: number): number {
  const lsw = (x & 0xffff) + (y & 0xffff);
  const msw = (x >> 16) + (y >> 16) + (lsw >> 16);
  return (msw << 16) | (lsw & 0xffff);
}

function bitRotateLeft(num: number, cnt: number): number {
  return (num << cnt) | (num >>> (32 - cnt));
}

function md5cmn(q: number, a: number, b: number, x: number, s: number, t: number): number {
  return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b);
}

function md5ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5cmn((b & c) | (~b & d), a, b, x, s, t);
}

function md5gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5cmn((b & d) | (c & ~d), a, b, x, s, t);
}

function md5hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5cmn(b ^ c ^ d, a, b, x, s, t);
}

function md5ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5cmn(c ^ (b | ~d), a, b, x, s, t);
}

export function md5(string: string): string {
  const utf8 = unescape(encodeURIComponent(string));
  const words: number[] = [];
  for (let i = 0; i < utf8.length * 8; i += 8) {
    words[i >> 5] |= (utf8.charCodeAt(i / 8) & 0xff) << (i % 32);
  }
  const len = utf8.length * 8;
  words[len >> 5] |= 0x80 << (len % 32);
  words[(((len + 64) >>> 9) << 4) + 14] = len;

  let a = 1732584193;
  let b = -271733879;
  let c = -1732584194;
  let d = 271733878;

  for (let i = 0; i < words.length; i += 16) {
    const olda = a;
    const oldb = b;
    const oldc = c;
    const oldd = d;

    a = md5ff(a, b, c, d, words[i + 0] || 0, 7, -680876936);
    d = md5ff(d, a, b, c, words[i + 1] || 0, 12, -389564586);
    c = md5ff(c, d, a, b, words[i + 2] || 0, 17, 606105819);
    b = md5ff(b, c, d, a, words[i + 3] || 0, 22, -1044525330);
    a = md5ff(a, b, c, d, words[i + 4] || 0, 7, -176418897);
    d = md5ff(d, a, b, c, words[i + 5] || 0, 12, 1200080426);
    c = md5ff(c, d, a, b, words[i + 6] || 0, 17, -1473231341);
    b = md5ff(b, c, d, a, words[i + 7] || 0, 22, -45705983);
    a = md5ff(a, b, c, d, words[i + 8] || 0, 7, 1770035416);
    d = md5ff(d, a, b, c, words[i + 9] || 0, 12, -1958414417);
    c = md5ff(c, d, a, b, words[i + 10] || 0, 17, -42063);
    b = md5ff(b, c, d, a, words[i + 11] || 0, 22, -1990404162);
    a = md5ff(a, b, c, d, words[i + 12] || 0, 7, 1804603682);
    d = md5ff(d, a, b, c, words[i + 13] || 0, 12, -40341101);
    c = md5ff(c, d, a, b, words[i + 14] || 0, 17, -1502002290);
    b = md5ff(b, c, d, a, words[i + 15] || 0, 22, 1236535329);

    a = md5gg(a, b, c, d, words[i + 1] || 0, 5, -165796510);
    d = md5gg(d, a, b, c, words[i + 6] || 0, 9, -1069501632);
    c = md5gg(c, d, a, b, words[i + 11] || 0, 14, 643717713);
    b = md5gg(b, c, d, a, words[i + 0] || 0, 20, -373897302);
    a = md5gg(a, b, c, d, words[i + 5] || 0, 5, -701558691);
    d = md5gg(d, a, b, c, words[i + 10] || 0, 9, 38016083);
    c = md5gg(c, d, a, b, words[i + 15] || 0, 14, -660478335);
    b = md5gg(b, c, d, a, words[i + 4] || 0, 20, -405537848);
    a = md5gg(a, b, c, d, words[i + 9] || 0, 5, 568446438);
    d = md5gg(d, a, b, c, words[i + 14] || 0, 9, -1019803690);
    c = md5gg(c, d, a, b, words[i + 3] || 0, 14, -187363961);
    b = md5gg(b, c, d, a, words[i + 8] || 0, 20, 1163531501);
    a = md5gg(a, b, c, d, words[i + 13] || 0, 5, -1444681467);
    d = md5gg(d, a, b, c, words[i + 2] || 0, 9, -51403784);
    c = md5gg(c, d, a, b, words[i + 7] || 0, 14, 1735328473);
    b = md5gg(b, c, d, a, words[i + 12] || 0, 20, -1926607734);

    a = md5hh(a, b, c, d, words[i + 5] || 0, 4, -378558);
    d = md5hh(d, a, b, c, words[i + 8] || 0, 11, -2022574463);
    c = md5hh(c, d, a, b, words[i + 11] || 0, 16, 1839030562);
    b = md5hh(b, c, d, a, words[i + 14] || 0, 23, -35309556);
    a = md5hh(a, b, c, d, words[i + 1] || 0, 4, -1530992060);
    d = md5hh(d, a, b, c, words[i + 4] || 0, 11, 1272893353);
    c = md5hh(c, d, a, b, words[i + 7] || 0, 16, -155497632);
    b = md5hh(b, c, d, a, words[i + 10] || 0, 23, -1094730640);
    a = md5hh(a, b, c, d, words[i + 13] || 0, 4, 681279174);
    d = md5hh(d, a, b, c, words[i + 0] || 0, 11, -358537222);
    c = md5hh(c, d, a, b, words[i + 3] || 0, 16, -722521979);
    b = md5hh(b, c, d, a, words[i + 6] || 0, 23, 76029189);
    a = md5hh(a, b, c, d, words[i + 9] || 0, 4, -640364487);
    d = md5hh(d, a, b, c, words[i + 12] || 0, 11, -421815835);
    c = md5hh(c, d, a, b, words[i + 15] || 0, 16, 530742520);
    b = md5hh(b, c, d, a, words[i + 2] || 0, 23, -995338651);

    a = md5ii(a, b, c, d, words[i + 0] || 0, 6, -198630844);
    d = md5ii(d, a, b, c, words[i + 7] || 0, 10, 1126891415);
    c = md5ii(c, d, a, b, words[i + 14] || 0, 15, -1416354905);
    b = md5ii(b, c, d, a, words[i + 5] || 0, 21, -57434055);
    a = md5ii(a, b, c, d, words[i + 12] || 0, 6, 1700485571);
    d = md5ii(d, a, b, c, words[i + 3] || 0, 10, -1894986606);
    c = md5ii(c, d, a, b, words[i + 10] || 0, 15, -1051523);
    b = md5ii(b, c, d, a, words[i + 1] || 0, 21, -2054922799);
    a = md5ii(a, b, c, d, words[i + 8] || 0, 6, 1873313359);
    d = md5ii(d, a, b, c, words[i + 15] || 0, 10, -30611744);
    c = md5ii(c, d, a, b, words[i + 6] || 0, 15, -1560198380);
    b = md5ii(b, c, d, a, words[i + 13] || 0, 21, 1309151649);
    a = md5ii(a, b, c, d, words[i + 4] || 0, 6, -145523070);
    d = md5ii(d, a, b, c, words[i + 11] || 0, 10, -1120210379);
    c = md5ii(c, d, a, b, words[i + 2] || 0, 15, 718787259);
    b = md5ii(b, c, d, a, words[i + 9] || 0, 21, -343485551);

    a = safeAdd(a, olda);
    b = safeAdd(b, oldb);
    c = safeAdd(c, oldc);
    d = safeAdd(d, oldd);
  }

  const hexChars = "0123456789abcdef";
  let output = "";
  for (const n of [a, b, c, d]) {
    for (let j = 0; j < 4; j++) {
      output += hexChars.charAt((n >> (j * 8 + 4)) & 0x0f) + hexChars.charAt((n >> (j * 8)) & 0x0f);
    }
  }
  return output;
}

/**
 * Builds the canonical PayFast parameter query string.
 */
export function buildPayFastParamString(
  data: Record<string, string | undefined>,
  passphrase?: string,
): string {
  let paramString = "";
  const keys = Object.keys(data).filter((k) => k !== "signature");

  for (const key of keys) {
    const val = data[key];
    if (val !== undefined && val !== "") {
      paramString += `${key}=${encodeURIComponent(val.trim()).replace(/%20/g, "+")}&`;
    }
  }

  paramString = paramString.slice(0, -1);
  if (passphrase && passphrase.trim()) {
    paramString += `&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, "+")}`;
  }

  return paramString;
}

/**
 * Generates an MD5 signature for PayFast parameters.
 */
export async function generatePayFastSignature(
  data: Record<string, string | undefined>,
  passphrase?: string,
): Promise<string> {
  const paramString = buildPayFastParamString(data, passphrase);
  return md5(paramString);
}

/**
 * Verifies the incoming PayFast signature against payload and optional passphrase.
 */
export async function verifyPayFastSignature(
  data: PayFastPayload,
  passphrase?: string,
): Promise<boolean> {
  const receivedSig = data.signature;
  if (!receivedSig) return false;

  const calculatedSig = await generatePayFastSignature(data, passphrase);
  return calculatedSig.toLowerCase() === receivedSig.toLowerCase();
}

/**
 * Validates the transaction with PayFast host via server-to-server POST.
 */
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

/**
 * Creates full payment checkout payload for redirecting the customer to PayFast.
 */
export async function createPayFastPaymentPayload(
  config: PayFastOrderConfig,
): Promise<PayFastCheckoutData> {
  const isSandbox =
    config.isSandbox ??
    (typeof process !== "undefined" && process.env?.PAYFAST_SANDBOX !== "false");

  const merchantId =
    config.merchantId ||
    (typeof process !== "undefined" ? process.env?.PAYFAST_MERCHANT_ID : undefined) ||
    PAYFAST_SANDBOX_MERCHANT_ID;

  const merchantKey =
    config.merchantKey ||
    (typeof process !== "undefined" ? process.env?.PAYFAST_MERCHANT_KEY : undefined) ||
    PAYFAST_SANDBOX_MERCHANT_KEY;

  const passphrase =
    config.passphrase ||
    (typeof process !== "undefined" ? process.env?.PAYFAST_PASSPHRASE : undefined);

  const actionUrl = isSandbox ? PAYFAST_SANDBOX_URL : PAYFAST_LIVE_URL;

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : typeof process !== "undefined" && process.env?.BASE_URL
        ? process.env.BASE_URL
        : "https://frashioncart.com";

  const fields: Record<string, string> = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: config.returnUrl || `${baseUrl}/cart?payment=success&orderId=${config.orderId}`,
    cancel_url: config.cancelUrl || `${baseUrl}/cart?payment=cancelled&orderId=${config.orderId}`,
    notify_url: config.notifyUrl || `${baseUrl}/api/webhooks/payfast`,
    name_first: config.customer.firstName || "Customer",
    name_last: config.customer.lastName || "Client",
    email_address: config.customer.email,
    cell_number: config.customer.phone || "",
    m_payment_id: config.orderId,
    amount: config.amount.toFixed(2),
    item_name: `FrashionCart Order #${config.orderNumber}`,
    item_description:
      config.itemDescription ||
      "Luxury fashion items from independent South African designers on FrashionCart S.A.",
    custom_str1: config.orderId,
    custom_str2: config.orderNumber,
  };

  // Remove empty keys
  for (const k of Object.keys(fields)) {
    if (!fields[k]) delete fields[k];
  }

  // Calculate signature
  fields.signature = await generatePayFastSignature(fields, passphrase);

  return {
    actionUrl,
    fields,
  };
}

/**
 * Handles incoming PayFast ITN (Instant Transaction Notification) webhook.
 */
export async function handlePayFastITN(
  payload: PayFastPayload,
  options?: {
    passphrase?: string;
    isSandbox?: boolean;
    skipHostValidation?: boolean;
  },
): Promise<PayFastITNResult> {
  const passphrase =
    options?.passphrase ||
    (typeof process !== "undefined" ? process.env?.PAYFAST_PASSPHRASE : undefined);

  // 1. Verify signature
  const isSigValid = await verifyPayFastSignature(payload, passphrase);
  if (!isSigValid) {
    return {
      valid: false,
      paymentStatus: "UNKNOWN",
      amountGross: 0,
      error: "Signature mismatch: ITN payload could not be verified",
    };
  }

  // 2. Validate with host if not explicitly skipped
  const isSandbox = options?.isSandbox ?? true;
  if (!options?.skipHostValidation) {
    const isHostValid = await validatePayFastWithHost(payload, isSandbox);
    if (!isHostValid) {
      return {
        valid: false,
        paymentStatus: "UNKNOWN",
        amountGross: 0,
        error: "PayFast host validation failed (query/validate returned non-VALID)",
      };
    }
  }

  const rawStatus = (payload.payment_status || "").toUpperCase();
  let paymentStatus: PayFastITNResult["paymentStatus"] = "UNKNOWN";
  if (rawStatus === "COMPLETE") paymentStatus = "COMPLETE";
  else if (rawStatus === "FAILED") paymentStatus = "FAILED";
  else if (rawStatus === "CANCELLED") paymentStatus = "CANCELLED";

  const amountGross = parseFloat(payload.amount_gross || "0") || 0;
  const orderId = payload.custom_str1 || payload.m_payment_id;
  const orderNumber = payload.custom_str2;

  return {
    valid: true,
    orderId,
    orderNumber,
    paymentStatus,
    amountGross,
    pfPaymentId: payload.pf_payment_id,
  };
}
