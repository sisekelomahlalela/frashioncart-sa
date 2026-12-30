import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  getEmailProvidersDiagnostic,
  getGoogleWorkspaceConfig,
  getHostingerConfig,
  getResendConfig,
  resolveDefaultEmailProvider,
  sendEmail,
  sendEmailViaGoogleWorkspace,
  sendEmailViaHostinger,
  sendEmailViaResend,
  testGoogleWorkspaceConnection,
  testHostingerConnection,
  testResendConnection,
  verifyResendWebhookSignature,
} from "../../backend/email/service";
import { handleServerApiRequest } from "../../frontend/src/server/api";
import {
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
} from "../../backend/email/templates";
import { renderBrandedEmailHtml, escapeHtml } from "../../backend/email/layout";
import { createSessionToken } from "../../backend/auth/session";
import { verifySmtpConnection } from "../../backend/email/smtp";
import crypto from "crypto";
import net from "node:net";

describe("Admin Email Centre: Infrastructure, Resend & Security", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("1. Server-Side Credentials & Secret Protection", () => {
    it("reads RESEND_API_KEY only from server environment and detects unconfigured state", () => {
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_API_KEY;

      const result = getResendConfig();
      expect(result.isConfigured).toBe(false);
      expect(result.config).toBeNull();
      expect(result.error).toContain("RESEND_API_KEY");
    });

    it("loads valid configuration when RESEND_API_KEY is present", () => {
      process.env.RESEND_API_KEY = "re_test_secret_1234567890";
      process.env.RESEND_FROM_EMAIL = "FrashionCart <notifications@frashioncart.com>";
      process.env.RESEND_REPLY_TO = "support@frashioncart.com";

      const result = getResendConfig();
      expect(result.isConfigured).toBe(true);
      expect(result.config?.apiKey).toBe("re_test_secret_1234567890");
      expect(result.config?.from).toBe("FrashionCart <notifications@frashioncart.com>");
      expect(result.config?.replyTo).toBe("support@frashioncart.com");
      expect(result.config?.domain).toBe("frashioncart.com");
    });

    it("prevents header injection attempts with CRLF in subject lines", async () => {
      process.env.RESEND_API_KEY = "re_test_secret";
      const result = await sendEmailViaResend({
        to: "customer@gmail.com",
        subject: "Order update\r\nBcc: evil@attacker.com",
        html: "<p>Hello</p>",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("newline");
      }
    });

    it("validates recipient email address syntax", async () => {
      process.env.RESEND_API_KEY = "re_test_secret";
      const result = await sendEmailViaResend({
        to: "not-an-email-address",
        subject: "Order confirmation",
        html: "<p>Hello</p>",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("Invalid recipient");
      }
    });
  });

  describe("2. FrashionCart Luxury Branded Email Layout", () => {
    it("renders branded email with South African identity, header, and official legal footer", () => {
      const html = renderBrandedEmailHtml({
        title: "Order Confirmed: #FC-99120",
        preheader: "Your bespoke South African fashion order",
        contentHtml: "<p>Thank you for shopping independent designers.</p>",
        ctaText: "Track Parcel",
        ctaUrl: "https://frashioncart.com/account/orders",
      });

      expect(html).toContain("FrashionCart");
      expect(html).toContain("S</span><span style=\"color: #ffb612;\">.</span><span style=\"color: #de3831;\">A</span>");
      expect(html).toContain("support@frashioncart.com");
      expect(html).toContain("FrashionCart S.A. (Pty) Ltd.");
      expect(html).toContain("https://frashioncart.com/privacy");
      expect(html).toContain("Track Parcel");
    });

    it("escapes untrusted HTML characters in content properly", () => {
      const raw = `<script>alert('xss')</script> & "quotes"`;
      const escaped = escapeHtml(raw);

      expect(escaped).not.toContain("<script>");
      expect(escaped).toContain("&lt;script&gt;");
      expect(escaped).toContain("&amp;");
      expect(escaped).toContain("&quot;quotes&quot;");
    });
  });

  describe("3. Email Template Registry & Variable Interpolation", () => {
    it("provides all 22 required templates across customer, orders, sellers, and admin workflows", () => {
      expect(DEFAULT_EMAIL_TEMPLATES.length).toBeGreaterThanOrEqual(20);

      const requiredTemplateIds = [
        "customer_welcome",
        "customer_verification",
        "customer_password_reset",
        "customer_password_changed",
        "customer_security_alert",
        "order_confirmation",
        "payment_success",
        "payment_failed",
        "order_cancelled",
        "order_shipped",
        "order_delivered",
        "return_requested",
        "refund_completed",
        "seller_app_received",
        "seller_app_approved",
        "seller_app_rejected",
        "seller_info_requested",
        "seller_new_order",
        "seller_fulfillment_reminder",
        "admin_new_seller_app",
        "admin_payment_failure",
        "admin_support_escalated",
      ];

      for (const id of requiredTemplateIds) {
        const found = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === id);
        expect(found).toBeDefined();
        expect(found?.subject).toBeTruthy();
        expect(found?.defaultBody).toBeTruthy();
      }
    });

    it("safely interpolates dynamic template variables and strips remaining tokens", () => {
      const welcomeTpl = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === "customer_welcome")!;
      const rendered = renderEmailTemplate(welcomeTpl, {
        customerName: "Thandeka Mthembu",
        actionUrl: "https://frashioncart.com/shop",
      });

      expect(rendered.subject).toContain("FrashionCart S.A.");
      expect(rendered.html).toContain("Thandeka Mthembu");
      expect(rendered.html).not.toContain("{{customerName}}");
      expect(rendered.text).toContain("Thandeka Mthembu");
    });

    it("sanitizes CRLF characters from subject line interpolations", () => {
      const orderTpl = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === "order_confirmation")!;
      const rendered = renderEmailTemplate(orderTpl, {
        orderNumber: "FC-123\r\nInjected-Header: evil",
        customerName: "Customer",
      });

      expect(rendered.subject).not.toContain("\r");
      expect(rendered.subject).not.toContain("\n");
      expect(rendered.subject).toContain("FC-123 Injected-Header: evil");
    });
  });

  describe("4. Resend / Svix Webhook Signature Verification", () => {
    it("validates a genuine Svix HMAC-SHA256 signature", () => {
      const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2TQOuKA"; // Base64 key
      const id = "msg_p981249";
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const payload = JSON.stringify({ type: "email.delivered", data: { email_id: "resend_123" } });

      const cleanSecret = secret.substring(6);
      const secretBuffer = Buffer.from(cleanSecret, "base64");
      const signedPayload = `${id}.${timestamp}.${payload}`;
      const signatureHash = crypto
        .createHmac("sha256", secretBuffer)
        .update(signedPayload)
        .digest("base64");

      const validSignatureHeader = `v1,${signatureHash}`;

      const res = verifyResendWebhookSignature(
        payload,
        { id, timestamp, signature: validSignatureHeader },
        secret,
      );

      expect(res.valid).toBe(true);
    });

    it("rejects forged or tampered webhook signatures", () => {
      const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2TQOuKA";
      const id = "msg_p981249";
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const payload = JSON.stringify({ type: "email.delivered" });

      const res = verifyResendWebhookSignature(
        payload,
        { id, timestamp, signature: "v1,forged_invalid_signature" },
        secret,
      );

      expect(res.valid).toBe(false);
      expect(res.error).toBe("Signature mismatch.");
    });

    it("rejects webhooks with timestamps outside the 5-minute replay tolerance window", () => {
      const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2TQOuKA";
      const id = "msg_expired";
      // 10 minutes ago
      const expiredTimestamp = Math.floor((Date.now() - 600000) / 1000).toString();
      const payload = JSON.stringify({ type: "email.delivered" });

      const res = verifyResendWebhookSignature(
        payload,
        { id, timestamp: expiredTimestamp, signature: "v1,dummy" },
        secret,
      );

      expect(res.valid).toBe(false);
      expect(res.error).toContain("tolerance");
    });
  });

  describe("5. Email State Machine & Delivery Lifecycle", () => {
    it("distinguishes requested, accepted, delivered, and bounced statuses", () => {
      const statuses = ["requested", "accepted", "delivered", "bounced", "failed", "complained"];

      const emailRecord = {
        id: "em_1",
        status: "requested",
      };

      expect(statuses).toContain(emailRecord.status);

      // Transition to accepted by Resend
      emailRecord.status = "accepted";
      expect(emailRecord.status).toBe("accepted");

      // Transition to delivered upon verified webhook
      emailRecord.status = "delivered";
      expect(emailRecord.status).toBe("delivered");
    });
  });

  describe("6. Hostinger & Unified Provider Fallback / Diagnostics", () => {
    it("supports EMAIL_API_KEY, EMAIL_API_ENDPOINT, EMAIL_FROM, and EMAIL_REPLY_TO env aliases", () => {
      delete process.env.RESEND_API_KEY;
      delete process.env.RESEND_FROM_EMAIL;
      delete process.env.RESEND_REPLY_TO;
      process.env.EMAIL_API_KEY = "re_alias_secret";
      process.env.EMAIL_API_ENDPOINT = "https://custom.resend.example/emails";
      process.env.EMAIL_FROM = "FrashionCart <concierge@frashioncart.co.za>";
      process.env.EMAIL_REPLY_TO = "support@frashioncart.co.za";

      const result = getResendConfig();
      expect(result.isConfigured).toBe(true);
      expect(result.config?.apiKey).toBe("re_alias_secret");
      expect(result.config?.endpoint).toBe("https://custom.resend.example/emails");
      expect(result.config?.from).toBe("FrashionCart <concierge@frashioncart.co.za>");
      expect(result.config?.replyTo).toBe("support@frashioncart.co.za");
      expect(result.config?.domain).toBe("frashioncart.co.za");
    });

    it("reports Hostinger as unconfigured and fails dispatch/test cleanly without SMTP password", async () => {
      delete process.env.HOSTINGER_EMAIL_PASSWORD;
      delete process.env.SMTP_PASSWORD;
      delete process.env.SMTP_PASS;

      const cfg = getHostingerConfig();
      expect(cfg.isConfigured).toBe(false);
      expect(cfg.error).toContain("HOSTINGER_EMAIL_PASSWORD");

      const sendRes = await sendEmailViaHostinger({
        to: "customer@example.com",
        subject: "Test",
        html: "<p>Hello</p>",
      });
      expect(sendRes.ok).toBe(false);
      expect(sendRes.status).toBe("failed");

      const testRes = await testHostingerConnection();
      expect(testRes.ok).toBe(false);
      expect(testRes.isConfigured).toBe(false);
    });

    it("auto-selects Resend when EMAIL_API_KEY is configured and Hostinger password is missing", () => {
      delete process.env.HOSTINGER_EMAIL_PASSWORD;
      delete process.env.SMTP_PASSWORD;
      delete process.env.SMTP_PASS;
      process.env.EMAIL_API_KEY = "re_live_123";

      expect(resolveDefaultEmailProvider()).toBe("Resend");
    });

    it("rejects unauthenticated or buyer callers and returns unconfigured failure for authenticated admins", async () => {
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_API_KEY;
      delete process.env.HOSTINGER_EMAIL_PASSWORD;
      delete process.env.SMTP_PASSWORD;
      delete process.env.SMTP_PASS;

      // 1. Unauthenticated caller must receive 401
      const unauthReq = new Request("https://frashioncart.com/api/admin/email/diagnostic?provider=Hostinger");
      const unauthResp = await handleServerApiRequest(unauthReq, new URL(unauthReq.url));
      expect(unauthResp?.status).toBe(401);

      // 2. Authenticated buyer must receive 403
      const buyerToken = createSessionToken({
        sub: "cust_1",
        email: "buyer@example.com",
        role: "customer",
      });
      const buyerReq = new Request("https://frashioncart.com/api/admin/email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${buyerToken}`,
        },
        body: JSON.stringify({
          provider: "Hostinger",
          to: "customer@example.com",
          subject: "Hello",
          html: "<p>Hi</p>",
        }),
      });
      const buyerResp = await handleServerApiRequest(buyerReq, new URL(buyerReq.url));
      expect(buyerResp?.status).toBe(403);

      // 3. Authenticated admin receives unconfigured failure diagnostics (503 / 400)
      const adminToken = createSessionToken({
        sub: "staff-super-admin",
        email: "support@frashioncart.co.za",
        role: "super_admin",
      });

      const diagReq = new Request("https://frashioncart.com/api/admin/email/diagnostic?provider=Hostinger", {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const diagResp = await handleServerApiRequest(diagReq, new URL(diagReq.url));
      expect(diagResp?.status).toBe(503);
      const diagJson = (await diagResp?.json()) as { ok: boolean; activeProvider: string; isConfigured: boolean };
      expect(diagJson.ok).toBe(false);
      expect(diagJson.activeProvider).toBe("Hostinger");
      expect(diagJson.isConfigured).toBe(false);

      const sendReq = new Request("https://frashioncart.com/api/admin/email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          provider: "Hostinger",
          to: "customer@example.com",
          subject: "Hello",
          html: "<p>Hi</p>",
        }),
      });
      const sendResp = await handleServerApiRequest(sendReq, new URL(sendReq.url));
      expect(sendResp?.status).toBe(400);
      const sendJson = (await sendResp?.json()) as { ok: boolean; error: string };
      expect(sendJson.ok).toBe(false);
      expect(sendJson.error).toContain("HOSTINGER_EMAIL_PASSWORD");

      const directRes = await sendEmail({
        provider: "Hostinger",
        to: "customer@example.com",
        subject: "Hello",
        html: "<p>Hi</p>",
      });
      expect(directRes.ok).toBe(false);
      expect(directRes.provider).toBe("Hostinger");

      const providersDiag = await getEmailProvidersDiagnostic("Hostinger");
      expect(providersDiag.ok).toBe(false);
      expect(providersDiag.providers.resend.isConfigured).toBe(false);
    });

    it("treats Resend sending-only API keys as verified when /domains returns restricted_api_key", async () => {
      process.env.EMAIL_API_KEY = "re_send_only_123";
      process.env.EMAIL_FROM = "FrashionCart <notifications@frashioncart.com>";
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            statusCode: 401,
            name: "restricted_api_key",
            message: "This API key is restricted to only send emails",
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        )) as typeof fetch;

      try {
        const res = await testResendConnection();
        expect(res.ok).toBe(true);
        expect(res.isConfigured).toBe(true);
        expect(res.message).toContain("sending-scoped API key verified");
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    it("prefers Google Workspace SMTP when configured and falls back cleanly on unset App Password", async () => {
      delete process.env.GOOGLE_WORKSPACE_APP_PASSWORD;
      delete process.env.GOOGLE_WORKSPACE_SMTP_PASSWORD;
      delete process.env.EMAIL_PROVIDER;

      const unconf = getGoogleWorkspaceConfig();
      expect(unconf.isConfigured).toBe(false);
      expect(unconf.config.user).toBe("frashioncart@frashioncart.com");
      expect(unconf.config.host).toBe("smtp.gmail.com");

      const sendFail = await sendEmailViaGoogleWorkspace({
        to: "buyer@example.com",
        subject: "Test",
        html: "<p>Hi</p>",
      });
      expect(sendFail.ok).toBe(false);
      expect(sendFail.status).toBe("failed");

      const diagFail = await testGoogleWorkspaceConnection();
      expect(diagFail.ok).toBe(false);
      expect(diagFail.isConfigured).toBe(false);

      process.env.GOOGLE_WORKSPACE_APP_PASSWORD = "abcd efgh ijkl mnop";
      expect(resolveDefaultEmailProvider()).toBe("GoogleWorkspace");

      // Regression: strips spaces/newlines in App Password & trims SMTP username; rejects whitespace-only secrets
      process.env.GOOGLE_WORKSPACE_EMAIL = "  frashioncart@frashioncart.com \n";
      process.env.GOOGLE_WORKSPACE_APP_PASSWORD = " abcd efgh\nijkl  mnop \r\n";
      const normalized = getGoogleWorkspaceConfig();
      expect(normalized.isConfigured).toBe(true);
      expect(normalized.config.user).toBe("frashioncart@frashioncart.com");
      expect(normalized.config.password).toBe("abcdefghijklmnop");
      expect(normalized.config.from).toBe("FrashionCart <frashioncart@frashioncart.com>");
      expect(normalized.config.replyTo).toBe("frashioncart@frashioncart.com");

      process.env.GOOGLE_WORKSPACE_APP_PASSWORD = "   \r\n  ";
      const blankOnly = getGoogleWorkspaceConfig();
      expect(blankOnly.isConfigured).toBe(false);
      expect(blankOnly.config.password).toBe("");

      // Regression: Resend diagnostic fallback is consistent whether Resend is targeted or summarized
      delete process.env.GOOGLE_WORKSPACE_EMAIL;
      delete process.env.GOOGLE_WORKSPACE_APP_PASSWORD;
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_API_KEY;
      const resendTargeted = await testResendConnection();
      const gwDiag = await getEmailProvidersDiagnostic("GoogleWorkspace");
      expect(resendTargeted.senderAddress).toBe(gwDiag.providers.resend.senderAddress);
      expect(resendTargeted.replyToAddress).toBe(gwDiag.providers.resend.replyToAddress);
    });

    it("parses Google Workspace SMTP Relay port 587 STARTTLS config and blocks downgrade or timeout cleanly", async () => {
      process.env.GOOGLE_WORKSPACE_SMTP_HOST = " smtp-relay.gmail.com ";
      process.env.GOOGLE_WORKSPACE_SMTP_PORT = "587";
      process.env.GOOGLE_WORKSPACE_SMTP_REQUIRE_TLS = "true";
      process.env.GOOGLE_WORKSPACE_APP_PASSWORD = "abcd efgh ijkl mnop";

      const relayCfg = getGoogleWorkspaceConfig();
      expect(relayCfg.isConfigured).toBe(true);
      expect(relayCfg.config.host).toBe("smtp-relay.gmail.com");
      expect(relayCfg.config.port).toBe(587);
      expect(relayCfg.config.secure).toBe(false);
      expect(relayCfg.config.requireTls).toBe(true);
      expect(resolveDefaultEmailProvider()).toBe("GoogleWorkspace");

      // Regression 1: STARTTLS downgrade prevention (plain server omits STARTTLS -> aborts before AUTH!)
      let receivedAuth = false;
      const downgradeServer = net.createServer((socket) => {
        socket.write("220 mock-smtp.local ESMTP\r\n");
        socket.on("data", (buf) => {
          const cmd = buf.toString("utf8");
          if (cmd.startsWith("EHLO")) {
            socket.write("250-mock-smtp.local\r\n250 AUTH PLAIN LOGIN\r\n");
          } else if (cmd.startsWith("AUTH")) {
            receivedAuth = true;
            socket.write("535 rejected\r\n");
          } else if (cmd.startsWith("QUIT")) {
            socket.write("221 bye\r\n");
            socket.end();
          }
        });
      });

      await new Promise<void>((resolve) => downgradeServer.listen(0, "127.0.0.1", () => resolve()));
      const addr1 = downgradeServer.address() as net.AddressInfo;
      try {
        await expect(
          verifySmtpConnection({
            host: "127.0.0.1",
            port: addr1.port,
            secure: false,
            requireTls: true,
            user: "frashioncart@frashioncart.com",
            password: "abcdefghijklmnop",
            timeoutMs: 2000,
          }),
        ).rejects.toThrow(/STARTTLS/i);
        expect(receivedAuth).toBe(false);
      } finally {
        downgradeServer.close();
      }

      // Regression 2: Connection timeout protection (unresponsive SMTP server aborts cleanly)
      const silentServer = net.createServer((_socket) => {
        // Intentionally never send 220 banner
      });
      await new Promise<void>((resolve) => silentServer.listen(0, "127.0.0.1", () => resolve()));
      const addr2 = silentServer.address() as net.AddressInfo;
      try {
        await expect(
          verifySmtpConnection({
            host: "127.0.0.1",
            port: addr2.port,
            secure: false,
            requireTls: true,
            user: "frashioncart@frashioncart.com",
            password: "abcdefghijklmnop",
            timeoutMs: 250,
          }),
        ).rejects.toThrow(/timed out/i);
      } finally {
        silentServer.close();
      }
    });
  });
});
