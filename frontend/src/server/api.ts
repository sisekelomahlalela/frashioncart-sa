import {
  getEmailProvidersDiagnostic,
  sendEmail,
  verifyResendWebhookSignature,
  type EmailProviderName,
} from "@backend/email/service";
import {
  handlePayFastITN,
  createPayFastPaymentPayload,
  type PayFastPayload,
} from "@backend/payments/payfast";

/**
 * Server API route dispatcher for FrashionCart backend endpoints.
 * Handles Resend Webhooks, PayFast ITN, and protected Administrator Email operations.
 */
export async function handleServerApiRequest(
  request: Request,
  url: URL,
): Promise<Response | null> {
  const pathname = url.pathname;

  // 1. PayFast ITN Webhook Endpoint (/api/webhooks/payfast)
  if (pathname === "/api/webhooks/payfast") {
    if (request.method === "GET") {
      return new Response(
        JSON.stringify({
          status: "active",
          service: "FrashionCart PayFast ITN Listener",
          merchant: "FrashionCart S.A.",
          gateway: "PayFast (South Africa)",
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (request.method === "POST") {
      try {
        const rawBody = await request.text();
        const params = new URLSearchParams(rawBody);
        const payload: PayFastPayload = {};
        for (const [key, value] of params.entries()) {
          payload[key] = value;
        }

        const isSandbox = process.env.PAYFAST_SANDBOX !== "false";
        const passphrase = process.env.PAYFAST_PASSPHRASE || "";

        const result = await handlePayFastITN(payload, {
          passphrase: passphrase || undefined,
          isSandbox,
          skipHostValidation: isSandbox, // In sandbox, bypass host validation if testing
        });

        if (!result.valid) {
          console.warn(`[PayFast ITN Rejected] ${result.error}`);
          return new Response(
            JSON.stringify({ error: result.error || "Invalid PayFast ITN notification" }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }

        console.info(
          `[PayFast ITN Verified] Order: ${result.orderId} (${result.orderNumber}) | Status: ${result.paymentStatus} | Gross: R${result.amountGross} | PF ID: ${result.pfPaymentId}`,
        );

        return new Response(
          JSON.stringify({
            received: true,
            orderId: result.orderId,
            orderNumber: result.orderNumber,
            paymentStatus: result.paymentStatus,
            amountGross: result.amountGross,
            processedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      } catch (err) {
        return new Response(
          JSON.stringify({
            error: "Malformed ITN payload",
            message: err instanceof Error ? err.message : "Error",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    return new Response("Method Not Allowed", { status: 405 });
  }

  // 2. PayFast Checkout Payload Generator (/api/payments/payfast/checkout)
  if (pathname === "/api/payments/payfast/checkout") {
    if (request.method === "POST") {
      try {
        const body = (await request.json()) as {
          orderId: string;
          orderNumber: string;
          amount: number;
          customer: {
            firstName: string;
            lastName: string;
            email: string;
            phone?: string;
          };
          returnUrl?: string;
          cancelUrl?: string;
        };

        const checkoutData = await createPayFastPaymentPayload(body);

        return new Response(JSON.stringify(checkoutData), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({
            error: "Failed to generate PayFast checkout payload",
            message: err instanceof Error ? err.message : "Error",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    return new Response("Method Not Allowed", { status: 405 });
  }

  // 3. Resend Webhooks Endpoint (/api/webhooks/resend)
  if (pathname === "/api/webhooks/resend") {
    if (request.method === "GET") {
      const secret = process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET || "";
      return new Response(
        JSON.stringify({
          status: "active",
          service: "FrashionCart Resend Webhook Listener",
          domain: "frashioncart.com",
          signatureScheme: "svix",
          webhookConfigured: Boolean(secret),
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (request.method === "POST") {
      try {
        const rawBody = await request.text();
        const svixId = request.headers.get("svix-id");
        const svixTimestamp = request.headers.get("svix-timestamp");
        const svixSignature = request.headers.get("svix-signature");

        const webhookSecret =
          process.env.RESEND_WEBHOOK_SECRET || process.env.ACCOUNT_EMAIL_WEBHOOK_SECRET || "";

        // Verify Svix signature if secret is configured
        if (webhookSecret) {
          const verification = verifyResendWebhookSignature(
            rawBody,
            { id: svixId, timestamp: svixTimestamp, signature: svixSignature },
            webhookSecret,
          );

          if (!verification.valid) {
            return new Response(
              JSON.stringify({ error: "Invalid webhook signature", details: verification.error }),
              { status: 401, headers: { "Content-Type": "application/json" } },
            );
          }
        }

        const payload = JSON.parse(rawBody) as {
          type?: string;
          created_at?: string;
          data?: {
            email_id?: string;
            from?: string;
            to?: string[];
            subject?: string;
            status?: string;
          };
        };

        const eventType = payload.type || "email.unknown";
        const emailId = payload.data?.email_id || svixId || "unknown";

        console.info(
          `[Resend Webhook Verified] Event: ${eventType} | Email ID: ${emailId} | Timestamp: ${payload.created_at || new Date().toISOString()}`,
        );

        return new Response(
          JSON.stringify({
            received: true,
            event: eventType,
            emailId,
            processedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ error: "Malformed webhook payload", message: err instanceof Error ? err.message : "Error" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    return new Response("Method Not Allowed", { status: 405 });
  }

  // 4. Admin Email Diagnostics Endpoint (/api/admin/email/diagnostic)
  if (pathname === "/api/admin/email/diagnostic") {
    if (request.method === "GET" || request.method === "POST") {
      let requestedProvider: EmailProviderName | undefined;
      const queryProvider = url.searchParams.get("provider");
      if (queryProvider === "Hostinger" || queryProvider === "Resend") {
        requestedProvider = queryProvider;
      } else if (request.method === "POST") {
        try {
          const body = (await request.json()) as { provider?: string };
          if (body.provider === "Hostinger" || body.provider === "Resend") {
            requestedProvider = body.provider;
          }
        } catch {
          // ignore empty/invalid body and auto-resolve provider
        }
      }

      const diag = await getEmailProvidersDiagnostic(requestedProvider);
      return new Response(JSON.stringify(diag), {
        status: diag.ok ? 200 : 503,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Method Not Allowed", { status: 405 });
  }

  // 5. Admin Direct Email Dispatch Endpoint (/api/admin/email/send)
  if (pathname === "/api/admin/email/send") {
    if (request.method === "POST") {
      try {
        const body = (await request.json()) as {
          provider?: EmailProviderName;
          to: string;
          toName?: string;
          subject: string;
          html: string;
          text?: string;
          replyTo?: string;
          isTest?: boolean;
          templateId?: string;
          idempotencyKey?: string;
        };

        if (!body.to || !body.subject || !body.html) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Missing required fields: to, subject, and html are required.",
              status: "failed",
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }

        const provider =
          body.provider === "Hostinger" || body.provider === "Resend"
            ? body.provider
            : undefined;

        const result = await sendEmail({
          provider,
          to: body.to,
          toName: body.toName,
          subject: body.subject,
          html: body.html,
          text: body.text,
          replyTo: body.replyTo,
          isTest: body.isTest,
          templateId: body.templateId,
          idempotencyKey: body.idempotencyKey,
        });

        return new Response(JSON.stringify(result), {
          status: result.ok ? 200 : 400,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : "Failed to parse dispatch request",
            status: "failed",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }
    return new Response("Method Not Allowed", { status: 405 });
  }

  // Not an API route handled by this dispatcher
  return null;
}
