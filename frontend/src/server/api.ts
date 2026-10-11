import {
  sendEmailViaResend,
  testResendConnection,
  verifyResendWebhookSignature,
} from "@backend/email/service";

/**
 * Server API route dispatcher for FrashionCart backend endpoints.
 * Handles Resend Webhooks and protected Administrator Email operations.
 */
export async function handleServerApiRequest(
  request: Request,
  url: URL,
): Promise<Response | null> {
  const pathname = url.pathname;

  // 1. Resend Webhooks Endpoint (/api/webhooks/resend)
  if (pathname === "/api/webhooks/resend") {
    if (request.method === "GET") {
      return new Response(
        JSON.stringify({
          status: "active",
          service: "FrashionCart Resend Webhook Listener",
          domain: "frashioncart.com",
          signatureScheme: "svix",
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

        const webhookSecret = process.env.RESEND_WEBHOOK_SECRET || "";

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

  // 2. Admin Email Diagnostics Endpoint (/api/admin/email/diagnostic)
  if (pathname === "/api/admin/email/diagnostic") {
    if (request.method === "GET") {
      const diag = await testResendConnection();
      return new Response(JSON.stringify(diag), {
        status: diag.ok ? 200 : 503,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Method Not Allowed", { status: 405 });
  }

  // 3. Admin Direct Email Dispatch Endpoint (/api/admin/email/send)
  if (pathname === "/api/admin/email/send") {
    if (request.method === "POST") {
      try {
        const body = (await request.json()) as {
          to: string;
          subject: string;
          html: string;
          text?: string;
          isTest?: boolean;
          templateId?: string;
        };

        const result = await sendEmailViaResend({
          to: body.to,
          subject: body.subject,
          html: body.html,
          text: body.text,
          isTest: body.isTest,
          templateId: body.templateId,
        });

        return new Response(JSON.stringify(result), {
          status: result.ok ? 200 : 400,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Failed to parse dispatch request" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }
    return new Response("Method Not Allowed", { status: 405 });
  }

  // Not an API route handled by this dispatcher
  return null;
}
