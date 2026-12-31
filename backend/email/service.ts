import crypto from "crypto";
import { sendSmtpMail, verifySmtpConnection } from "./smtp";
import type { EmailCategory, EmailProviderName, EmailStatus } from "@shared/types/email";

export type { EmailProviderName };

export type ResendConfig = {
  apiKey: string;
  from: string;
  replyTo: string;
  domain: string;
  endpoint: string;
};

function extractDomainFromAddress(address: string, fallback: string): string {
  const match = address.match(/@([a-zA-Z0-9.-]+)/);
  return match ? match[1].toLowerCase() : fallback;
}

/**
 * Safely loads server-side Resend / HTTP mail API configuration without exposing credentials.
 */
export function getResendConfig(): { config: ResendConfig | null; isConfigured: boolean; error?: string } {
  const apiKey = process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY;
  const from = (
    process.env.RESEND_FROM_EMAIL ||
    process.env.EMAIL_FROM ||
    "FrashionCart <notifications@frashioncart.com>"
  ).trim();
  const replyTo = (
    process.env.RESEND_REPLY_TO ||
    process.env.EMAIL_REPLY_TO ||
    "frashioncart@frashioncart.com"
  ).trim();
  const domain = extractDomainFromAddress(from, "frashioncart.com");
  const endpoint =
    process.env.RESEND_API_ENDPOINT ||
    process.env.EMAIL_API_ENDPOINT ||
    "https://api.resend.com/emails";

  if (!apiKey) {
    return {
      config: null,
      isConfigured: false,
      error: "RESEND_API_KEY / EMAIL_API_KEY server environment variable is not configured.",
    };
  }

  return {
    config: {
      apiKey,
      from,
      replyTo,
      domain,
      endpoint,
    },
    isConfigured: true,
  };
}

export type SendEmailParams = {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  templateId?: string;
  category?: EmailCategory;
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
  isTest?: boolean;
};

export type SendEmailResult =
  | {
      ok: true;
      providerMessageId: string;
      status: EmailStatus;
      deliveredSimulated?: boolean;
    }
  | {
      ok: false;
      error: string;
      status: "failed";
    };

/**
 * Sends an email securely through Resend REST API or simulates safe sandbox response if key is pending.
 */
export async function sendEmailViaResend(params: SendEmailParams): Promise<SendEmailResult> {
  const { to, subject, html, text, replyTo } = params;

  // Basic RFC email format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(to.trim())) {
    return { ok: false, error: `Invalid recipient email address: "${to}"`, status: "failed" };
  }

  // Header injection protection
  if (/[\r\n]/.test(subject)) {
    return { ok: false, error: "Subject contains invalid newline characters.", status: "failed" };
  }

  const { config, isConfigured, error } = getResendConfig();

  if (!isConfigured || !config) {
    // Return structured failure with diagnostic explanation
    return {
      ok: false,
      error: error || "Email service unconfigured: RESEND_API_KEY is missing.",
      status: "failed",
    };
  }

  try {
    const payload = {
      from: config.from,
      to: [to.trim()],
      reply_to: replyTo || config.replyTo,
      subject: subject.trim(),
      html,
      text: text || undefined,
      headers: {
        "X-Entity-Ref-ID": params.idempotencyKey || `fc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ...(params.isTest ? { "X-Test-Email": "true" } : {}),
      },
    };

    const response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      error?: string;
      statusCode?: number;
    };

    if (!response.ok || !data.id) {
      const errMsg = data.message || data.error || `HTTP ${response.status}: Failed to send message via Resend.`;
      return {
        ok: false,
        error: errMsg,
        status: "failed",
      };
    }

    return {
      ok: true,
      providerMessageId: data.id,
      status: "accepted",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network error during email dispatch.";
    return {
      ok: false,
      error: message,
      status: "failed",
    };
  }
}

/**
 * Diagnostic check to test Resend API connectivity without leaking secrets.
 */
export async function testResendConnection(): Promise<{
  ok: boolean;
  isConfigured: boolean;
  message: string;
  senderAddress: string;
  replyToAddress: string;
  domain: string;
}> {
  const { config, isConfigured, error } = getResendConfig();

  if (!isConfigured || !config) {
    return {
      ok: false,
      isConfigured: false,
      message: error || "RESEND_API_KEY is not configured.",
      senderAddress: (
        process.env.RESEND_FROM_EMAIL ||
        process.env.EMAIL_FROM ||
        "FrashionCart <notifications@frashioncart.com>"
      ).trim(),
      replyToAddress: (
        process.env.RESEND_REPLY_TO ||
        process.env.EMAIL_REPLY_TO ||
        "frashioncart@frashioncart.com"
      ).trim(),
      domain: "frashioncart.com",
    };
  }

  try {
    // Query Resend domains or API key status
    const response = await fetch("https://api.resend.com/domains", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (response.ok) {
      return {
        ok: true,
        isConfigured: true,
        message: `Resend connection verified successfully. Domain ${config.domain} active.`,
        senderAddress: config.from,
        replyToAddress: config.replyTo,
        domain: config.domain,
      };
    }

    const data = (await response.json().catch(() => ({}))) as { message?: string; name?: string };
    const apiMessage = data.message || "";
    if (
      (response.status === 401 || response.status === 403) &&
      (/restricted to only send/i.test(apiMessage) || data.name === "restricted_api_key")
    ) {
      return {
        ok: true,
        isConfigured: true,
        message: `Resend sending-scoped API key verified successfully. Ready to send via ${config.domain}.`,
        senderAddress: config.from,
        replyToAddress: config.replyTo,
        domain: config.domain,
      };
    }

    return {
      ok: false,
      isConfigured: true,
      message: apiMessage || `Provider returned status ${response.status}`,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
    };
  } catch (err) {
    return {
      ok: false,
      isConfigured: true,
      message: err instanceof Error ? err.message : "Could not reach Resend API server.",
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
    };
  }
}

/**
 * Verifies standard Resend / Svix webhook signatures.
 */
export function verifyResendWebhookSignature(
  payloadString: string,
  headers: {
    id?: string | null;
    timestamp?: string | null;
    signature?: string | null;
  },
  webhookSecret: string,
): { valid: boolean; error?: string } {
  const { id, timestamp, signature } = headers;

  if (!id || !timestamp || !signature) {
    return { valid: false, error: "Missing required Svix webhook headers." };
  }

  if (!webhookSecret) {
    return { valid: false, error: "RESEND_WEBHOOK_SECRET is not configured." };
  }

  try {
    // Check timestamp tolerance (prevent replay attacks, 5 minute window)
    const eventTime = parseInt(timestamp, 10) * 1000;
    const now = Date.now();
    if (isNaN(eventTime) || Math.abs(now - eventTime) > 5 * 60 * 1000) {
      return { valid: false, error: "Webhook timestamp outside 5-minute tolerance window." };
    }

    const cleanSecret = webhookSecret.startsWith("whsec_")
      ? webhookSecret.substring(6)
      : webhookSecret;

    const secretBuffer = Buffer.from(cleanSecret, "base64");
    const signedPayload = `${id}.${timestamp}.${payloadString}`;
    
    const computedSignature = crypto
      .createHmac("sha256", secretBuffer)
      .update(signedPayload)
      .digest("base64");

    // Check if signature contains v1 prefix
    const passedSignatures = signature.split(" ");
    for (const sig of passedSignatures) {
      const [version, hash] = sig.split(",");
      if (version === "v1" && hash === computedSignature) {
        return { valid: true };
      }
      if (sig === `v1,${computedSignature}` || sig === computedSignature) {
        return { valid: true };
      }
    }

    return { valid: false, error: "Signature mismatch." };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : "Signature verification failed." };
  }
}

export type HostingerConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
  replyTo: string;
  domain: string;
  webmailUrl: string;
};

/**
 * Loads Hostinger SMTP configuration for transactional and operational email delivery.
 */
export function getHostingerConfig(): {
  config: HostingerConfig;
  isConfigured: boolean;
  error?: string;
} {
  const host = process.env.HOSTINGER_SMTP_HOST || "smtp.hostinger.com";
  const parsedPort = parseInt(process.env.HOSTINGER_SMTP_PORT || "465", 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
  const secure = port === 465;
  const user = (
    process.env.HOSTINGER_EMAIL_USER ||
    process.env.SMTP_USER ||
    "frashioncart@frashioncart.com"
  ).trim();
  const password =
    process.env.HOSTINGER_EMAIL_PASSWORD ||
    process.env.SMTP_PASSWORD ||
    process.env.SMTP_PASS ||
    "";
  const from = process.env.HOSTINGER_FROM_EMAIL || `FrashionCart <${user}>`;
  const replyTo =
    process.env.HOSTINGER_REPLY_TO ||
    process.env.EMAIL_REPLY_TO ||
    "frashioncart@frashioncart.com";
  const domain = extractDomainFromAddress(from, "frashioncart.com");
  const webmailUrl = "https://mail.hostinger.com";

  return {
    config: {
      host,
      port,
      secure,
      user,
      password,
      from,
      replyTo,
      domain,
      webmailUrl,
    },
    isConfigured: Boolean(password),
    ...(password
      ? {}
      : {
          error:
            "HOSTINGER_EMAIL_PASSWORD server environment variable is not configured.",
        }),
  };
}

/**
 * Sends an email through Hostinger Business Mail SMTP infrastructure.
 */
export async function sendEmailViaHostinger(params: SendEmailParams): Promise<SendEmailResult> {
  const { to, subject, html, text, replyTo } = params;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(to.trim())) {
    return { ok: false, error: `Invalid recipient email address: "${to}"`, status: "failed" };
  }
  if (/[\r\n]/.test(subject)) {
    return { ok: false, error: "Subject contains invalid newline characters.", status: "failed" };
  }

  const { config, isConfigured, error } = getHostingerConfig();
  if (!isConfigured) {
    return {
      ok: false,
      error: error || "Hostinger SMTP password is not configured.",
      status: "failed",
    };
  }

  try {
    const { messageId } = await sendSmtpMail({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTls: true,
      user: config.user,
      password: config.password,
      from: config.from,
      to: to.trim(),
      replyTo: replyTo || config.replyTo,
      subject: subject.trim(),
      html,
      text,
    });

    return {
      ok: true,
      providerMessageId: messageId,
      status: "accepted",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send email via Hostinger SMTP.",
      status: "failed",
    };
  }
}

/**
 * Tests connection and authentication against the Hostinger SMTP server.
 */
export async function testHostingerConnection(): Promise<{
  ok: boolean;
  isConfigured: boolean;
  message: string;
  smtpHost: string;
  smtpPort: number;
  senderAddress: string;
  replyToAddress: string;
  domain: string;
  webmailUrl: string;
}> {
  const { config, isConfigured, error } = getHostingerConfig();
  if (!isConfigured) {
    return {
      ok: false,
      isConfigured: false,
      message: error || "HOSTINGER_EMAIL_PASSWORD is not configured.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  }

  try {
    await verifySmtpConnection({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTls: true,
      user: config.user,
      password: config.password,
    });
    return {
      ok: true,
      isConfigured: true,
      message: `Hostinger Business Mail SMTP verified successfully (${config.host}:${config.port}). Active sending domain: ${config.domain}.`,
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  } catch (err) {
    return {
      ok: false,
      isConfigured: true,
      message: err instanceof Error ? err.message : "Could not connect to Hostinger SMTP server.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  }
}

export type GoogleWorkspaceConfig = {
  host: string;
  port: number;
  secure: boolean;
  requireTls: boolean;
  user: string;
  password: string;
  from: string;
  replyTo: string;
  domain: string;
  webmailUrl: string;
};

/**
 * Loads Google Workspace SMTP / Relay configuration for FrashionCart domain delivery.
 */
export function getGoogleWorkspaceConfig(): {
  config: GoogleWorkspaceConfig;
  isConfigured: boolean;
  error?: string;
} {
  const host = (process.env.GOOGLE_WORKSPACE_SMTP_HOST || "smtp.gmail.com").trim();
  const parsedPort = parseInt((process.env.GOOGLE_WORKSPACE_SMTP_PORT || "465").trim(), 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
  const secure = port === 465;
  const requireTls = (process.env.GOOGLE_WORKSPACE_SMTP_REQUIRE_TLS ?? "true").trim().toLowerCase() !== "false";
  const user = (
    process.env.GOOGLE_WORKSPACE_EMAIL ||
    process.env.GOOGLE_WORKSPACE_SMTP_USER ||
    "frashioncart@frashioncart.com"
  ).trim();
  const password = (
    process.env.GOOGLE_WORKSPACE_APP_PASSWORD ||
    process.env.GOOGLE_WORKSPACE_SMTP_PASSWORD ||
    ""
  ).replace(/\s+/g, "");
  const from = (
    process.env.GOOGLE_WORKSPACE_FROM_EMAIL ||
    process.env.EMAIL_FROM ||
    `FrashionCart <${user}>`
  ).trim();
  const replyTo = (
    process.env.GOOGLE_WORKSPACE_REPLY_TO ||
    process.env.EMAIL_REPLY_TO ||
    user
  ).trim();
  const domain = extractDomainFromAddress(from, "frashioncart.com");

  return {
    config: {
      host,
      port,
      secure,
      requireTls,
      user,
      password,
      from,
      replyTo,
      domain,
      webmailUrl: "https://mail.google.com",
    },
    isConfigured: Boolean(password),
    ...(password
      ? {}
      : {
          error:
            "GOOGLE_WORKSPACE_APP_PASSWORD is not configured (Google Workspace requires a 16-char App Password or SMTP Relay authorization).",
        }),
  };
}

export async function sendEmailViaGoogleWorkspace(params: SendEmailParams): Promise<SendEmailResult> {
  const { to, subject, html, text, replyTo } = params;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(to.trim())) {
    return { ok: false, error: `Invalid recipient email address: "${to}"`, status: "failed" };
  }
  if (/[\r\n]/.test(subject)) {
    return { ok: false, error: "Subject contains invalid newline characters.", status: "failed" };
  }

  const { config, isConfigured, error } = getGoogleWorkspaceConfig();
  if (!isConfigured) {
    return {
      ok: false,
      error: error || "Google Workspace SMTP password is not configured.",
      status: "failed",
    };
  }

  try {
    const { messageId } = await sendSmtpMail({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTls: config.requireTls,
      user: config.user,
      password: config.password,
      from: config.from,
      to: to.trim(),
      replyTo: replyTo || config.replyTo,
      subject: subject.trim(),
      html,
      text,
    });

    return {
      ok: true,
      providerMessageId: messageId,
      status: "accepted",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send email via Google Workspace SMTP.",
      status: "failed",
    };
  }
}

export async function testGoogleWorkspaceConnection(): Promise<{
  ok: boolean;
  isConfigured: boolean;
  message: string;
  smtpHost: string;
  smtpPort: number;
  senderAddress: string;
  replyToAddress: string;
  domain: string;
  webmailUrl: string;
}> {
  const { config, isConfigured, error } = getGoogleWorkspaceConfig();
  if (!isConfigured) {
    return {
      ok: false,
      isConfigured: false,
      message: error || "GOOGLE_WORKSPACE_APP_PASSWORD is not configured.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  }

  try {
    await verifySmtpConnection({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTls: config.requireTls,
      user: config.user,
      password: config.password,
    });
    return {
      ok: true,
      isConfigured: true,
      message: `Google Workspace SMTP verified successfully (${config.host}:${config.port}). Active mailbox: ${config.user}.`,
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  } catch (err) {
    return {
      ok: false,
      isConfigured: true,
      message: err instanceof Error ? err.message : "Could not connect to Google Workspace SMTP server.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  }
}

/**
 * Selects the default active provider based on server environment configuration.
 */
export function resolveDefaultEmailProvider(): EmailProviderName {
  const override = process.env.EMAIL_PROVIDER;
  if (override === "GoogleWorkspace" || override === "Resend" || override === "Hostinger") {
    return override;
  }
  if (getGoogleWorkspaceConfig().isConfigured) return "GoogleWorkspace";
  if (getResendConfig().isConfigured) return "Resend";
  if (getHostingerConfig().isConfigured) return "Hostinger";
  return "Resend";
}

async function sendViaSpecificProvider(
  provider: EmailProviderName,
  params: SendEmailParams,
): Promise<SendEmailResult & { provider: EmailProviderName; from: string; replyTo: string }> {
  if (provider === "GoogleWorkspace") {
    const { config } = getGoogleWorkspaceConfig();
    const res = await sendEmailViaGoogleWorkspace(params);
    return { ...res, provider, from: config.from, replyTo: params.replyTo || config.replyTo };
  }
  if (provider === "Hostinger") {
    const { config } = getHostingerConfig();
    const res = await sendEmailViaHostinger(params);
    return { ...res, provider, from: config.from, replyTo: params.replyTo || config.replyTo };
  }
  const { config } = getResendConfig();
  const res = await sendEmailViaResend(params);
  return {
    ...res,
    provider: "Resend",
    from: config?.from || "FrashionCart <notifications@frashioncart.com>",
    replyTo: params.replyTo || config?.replyTo || "frashioncart@frashioncart.com",
  };
}

/**
 * Sends an email via the requested (or auto-resolved) provider, with automatic fallback to
 * any other configured gateway if no single provider was explicitly forced.
 */
export async function sendEmail(
  params: SendEmailParams & { provider?: EmailProviderName },
): Promise<SendEmailResult & { provider: EmailProviderName; from: string; replyTo: string }> {
  const primary = params.provider || resolveDefaultEmailProvider();
  const primaryResult = await sendViaSpecificProvider(primary, params);
  if (primaryResult.ok || params.provider) {
    return primaryResult;
  }

  const fallbacks: EmailProviderName[] = ["GoogleWorkspace", "Resend", "Hostinger"].filter(
    (p): p is EmailProviderName => p !== primary,
  );
  for (const fb of fallbacks) {
    const configured =
      fb === "GoogleWorkspace"
        ? getGoogleWorkspaceConfig().isConfigured
        : fb === "Hostinger"
          ? getHostingerConfig().isConfigured
          : getResendConfig().isConfigured;
    if (!configured) continue;
    const fbRes = await sendViaSpecificProvider(fb, params);
    if (fbRes.ok) return fbRes;
  }

  return primaryResult;
}

/**
 * Returns full diagnostic state for Google Workspace, Resend, and Hostinger gateways.
 */
export async function getEmailProvidersDiagnostic(requestedProvider?: EmailProviderName) {
  const activeProvider = requestedProvider || resolveDefaultEmailProvider();
  const googleSummary = (() => {
    const { config, isConfigured, error } = getGoogleWorkspaceConfig();
    return {
      ok: isConfigured,
      isConfigured,
      message: isConfigured
        ? "Google Workspace SMTP credentials configured."
        : error || "GOOGLE_WORKSPACE_APP_PASSWORD is not configured.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  })();

  const resendSummary = (() => {
    const { config, isConfigured, error } = getResendConfig();
    return {
      ok: isConfigured,
      isConfigured,
      message: isConfigured
        ? "Resend API key configured."
        : error || "RESEND_API_KEY / EMAIL_API_KEY is not configured.",
      senderAddress: config?.from || "FrashionCart <notifications@frashioncart.com>",
      replyToAddress: config?.replyTo || "frashioncart@frashioncart.com",
      domain: config?.domain || "frashioncart.com",
    };
  })();

  const hostingerSummary = (() => {
    const { config, isConfigured, error } = getHostingerConfig();
    return {
      ok: isConfigured,
      isConfigured,
      message: isConfigured
        ? "Hostinger SMTP credentials configured."
        : error || "HOSTINGER_EMAIL_PASSWORD is not configured.",
      smtpHost: config.host,
      smtpPort: config.port,
      senderAddress: config.from,
      replyToAddress: config.replyTo,
      domain: config.domain,
      webmailUrl: config.webmailUrl,
    };
  })();

  const [googleDiag, resendDiag, hostingerDiag] = await Promise.all([
    !requestedProvider || requestedProvider === "GoogleWorkspace"
      ? testGoogleWorkspaceConnection()
      : Promise.resolve(googleSummary),
    !requestedProvider || requestedProvider === "Resend"
      ? testResendConnection()
      : Promise.resolve(resendSummary),
    !requestedProvider || requestedProvider === "Hostinger"
      ? testHostingerConnection()
      : Promise.resolve(hostingerSummary),
  ]);

  const active =
    activeProvider === "GoogleWorkspace"
      ? googleDiag
      : activeProvider === "Hostinger"
        ? hostingerDiag
        : resendDiag;
  const webhookSecret =
    process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET || "";

  return {
    ok: active.ok,
    activeProvider,
    isConfigured: active.isConfigured,
    message: active.message,
    senderAddress: active.senderAddress,
    replyToAddress: active.replyToAddress,
    domain: active.domain,
    webhookConfigured: Boolean(webhookSecret),
    providers: {
      googleWorkspace: googleDiag,
      resend: resendDiag,
      hostinger: hostingerDiag,
    },
  };
}
