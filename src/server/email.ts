type TransactionalEmail = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

function emailConfig() {
  const apiKey = process.env.EMAIL_API_KEY;
  const from = process.env.EMAIL_FROM;
  const replyTo = process.env.EMAIL_REPLY_TO;
  const endpoint = process.env.EMAIL_API_ENDPOINT ?? "https://api.resend.com/emails";
  if (!apiKey || !from || !replyTo)
    throw new Error("Transactional email configuration is incomplete.");
  return { apiKey, from, replyTo, endpoint };
}

export async function sendTransactionalEmail(message: TransactionalEmail): Promise<void> {
  const config = emailConfig();
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: config.from,
      reply_to: config.replyTo,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) throw new Error("Transactional email provider rejected the message.");
}

export function sendWelcomeEmail(to: string, firstName: string) {
  return sendTransactionalEmail({
    to,
    subject: "Welcome to FrashionCart",
    text: `Welcome to FrashionCart, ${firstName}.`,
    html: `<p>Welcome to FrashionCart, ${firstName}.</p>`,
  });
}

export function sendBrandApplicationReceivedEmail(to: string, brandName: string) {
  return sendTransactionalEmail({
    to,
    subject: "Your FrashionCart brand application was received",
    text: `We received the application for ${brandName}.`,
    html: `<p>We received the application for <strong>${brandName}</strong>.</p>`,
  });
}

export function sendBrandApprovedEmail(to: string, brandName: string, brandId: string) {
  return sendTransactionalEmail({
    to,
    subject: "Your FrashionCart brand is approved",
    text: `${brandName} is approved. Brand ID: ${brandId}`,
    html: `<p><strong>${brandName}</strong> is approved.</p><p>Your FrashionCart Brand ID is <strong>${brandId}</strong>.</p>`,
  });
}

export function sendBrandRejectedEmail(to: string, brandName: string, reason: string) {
  return sendTransactionalEmail({
    to,
    subject: "An update on your FrashionCart brand application",
    text: `${brandName}: ${reason}`,
    html: `<p>There is an update on your <strong>${brandName}</strong> application.</p><p>${reason}</p>`,
  });
}

export function sendSecurityNotificationEmail(to: string, detail: string) {
  return sendTransactionalEmail({
    to,
    subject: "FrashionCart security notification",
    text: detail,
    html: `<p>${detail}</p>`,
  });
}
