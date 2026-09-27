// Supabase Edge Function: send a personalised welcome email from an outbox event.
// Configure a Database Webhook on public.account_email_outbox INSERT to call this
// function with header x-frashioncart-webhook-secret = ACCOUNT_EMAIL_WEBHOOK_SECRET.

type OutboxRecord = {
  id: string;
  event_type:
    | "customer_welcome"
    | "brand_welcome"
    | "seller_application_received"
    | "seller_application_status";
  recipient_email: string;
  payload: Record<string, string>;
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>'"]/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;",
      })[char]!,
  );

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (
    request.headers.get("x-frashioncart-webhook-secret") !==
    Deno.env.get("ACCOUNT_EMAIL_WEBHOOK_SECRET")
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await request.json();
  const record = (body.record ?? body) as OutboxRecord;
  if (!record?.id || !record.recipient_email || !record.event_type) {
    return new Response("Invalid outbox event", { status: 400 });
  }

  const firstName = escapeHtml(record.payload.firstName || "there");
  const isBrand = record.event_type === "brand_welcome";
  const isSellerApplication =
    record.event_type === "seller_application_received" ||
    record.event_type === "seller_application_status";
  const brandName = escapeHtml(record.payload.brandName);
  const brandId = escapeHtml(record.payload.brandId);
  const storeName = escapeHtml(record.payload.storeName);
  const applicationNumber = escapeHtml(record.payload.applicationNumber);
  const status = escapeHtml(record.payload.status?.replaceAll("_", " "));
  const reason = escapeHtml(record.payload.reason);
  const subject = isSellerApplication
    ? record.event_type === "seller_application_received"
      ? `Seller application received · ${record.payload.applicationNumber}`
      : `Seller application update · ${record.payload.applicationNumber}`
    : isBrand
      ? `Welcome to FrashionCart, ${record.payload.brandName}`
      : "Welcome to FrashionCart";
  const html = isSellerApplication
    ? record.event_type === "seller_application_received"
      ? `<h1>Application received, ${firstName}.</h1><p>We received the FrashionCart seller application for <strong>${storeName}</strong>.</p><p>Application ID: <strong>${applicationNumber}</strong></p><p>We’ll let you know when review begins or if we need more information.</p>`
      : `<h1>Application update, ${firstName}.</h1><p>Your application for <strong>${storeName}</strong> is now <strong>${status}</strong>.</p><p>Application ID: <strong>${applicationNumber}</strong></p>${reason ? `<p>${reason}</p>` : ""}<p>Sign in to FrashionCart to review your application status.</p>`
    : isBrand
      ? `<h1>Welcome, ${firstName}!</h1><p><strong>${brandName}</strong> is now in our review queue.</p><p>Your unique Brand ID is <strong>${brandId}</strong>. Keep it private and use your email and password to sign in.</p><p>We will email you once your brand is approved.</p>`
      : `<h1>Welcome, ${firstName}!</h1><p>Your FrashionCart account is ready. Confirm your email, then discover South African fashion made for you.</p>`;
  const text = isSellerApplication
    ? record.event_type === "seller_application_received"
      ? `We received the FrashionCart seller application for ${record.payload.storeName}. Application ID: ${record.payload.applicationNumber}.`
      : `Your application for ${record.payload.storeName} is now ${record.payload.status?.replaceAll("_", " ")}.${record.payload.reason ? ` ${record.payload.reason}` : ""}`
    : isBrand
      ? `Welcome, ${record.payload.firstName}! ${record.payload.brandName} is under review. Your unique Brand ID is ${record.payload.brandId}.`
      : `Welcome, ${record.payload.firstName}! Confirm your email, then start exploring FrashionCart.`;

  const resendResponse = await fetch(
    Deno.env.get("EMAIL_API_ENDPOINT") ?? "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("EMAIL_API_KEY") ?? ""}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: Deno.env.get("EMAIL_FROM"),
        reply_to: Deno.env.get("EMAIL_REPLY_TO"),
        to: [record.recipient_email],
        subject,
        html,
        text,
      }),
    },
  );
  if (!resendResponse.ok)
    return new Response("Email provider rejected the message", { status: 502 });
  return Response.json({ ok: true });
});
