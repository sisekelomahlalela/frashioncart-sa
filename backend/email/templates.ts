import { renderBrandedEmailHtml, escapeHtml } from "./layout";
import type { EmailTemplateDefinition } from "@shared/types/email";

export type TemplateVariables = Record<string, string | number | undefined | null>;

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateDefinition[] = [
  // --- CUSTOMER TEMPLATES ---
  {
    id: "customer_welcome",
    name: "Customer Welcome",
    description: "Sent when a customer registers their FrashionCart account.",
    category: "customer",
    subject: "Welcome to FrashionCart S.A. — Independent South African Fashion",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Welcome to FrashionCart S.A.</h1>
<p>Dear {{customerName}},</p>
<p>Thank you for joining <strong>FrashionCart S.A.</strong>, the premier marketplace celebrating bespoke tailoring, luxury streetwear, and independent designers across South Africa.</p>
<p>Your account is now active. Explore handcrafted collections from Cape Town to Johannesburg, connect with local artisans, and curate your personal South African style statement.</p>
<div style="margin: 24px 0; padding: 18px; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px;">
  <p style="margin: 0; color: #c5a059; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">Exclusive Shopper Benefits:</p>
  <ul style="margin: 10px 0 0 0; padding-left: 20px; color: #b5b3ad; font-size: 13px; line-height: 22px;">
    <li>Direct access to emerging and heritage South African fashion brands.</li>
    <li>Secure nationwide courier delivery & insured fulfillment.</li>
    <li>Dedicated customer support & hassle-free return guarantees.</li>
  </ul>
</div>
`,
    variables: ["customerName", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "customer_verification",
    name: "Email Verification",
    description: "Sent when an account requires email confirmation.",
    category: "customer",
    subject: "Verify your email address for FrashionCart S.A.",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Confirm Your Email</h1>
<p>Hello {{customerName}},</p>
<p>Please confirm your email address to complete your FrashionCart S.A. registration and secure your marketplace account.</p>
<div style="margin: 24px 0; padding: 18px; text-align: center; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px;">
  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #9c9a94; margin-bottom: 8px;">Your Verification Code:</div>
  <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #d4af37; font-family: monospace;">{{verificationCode}}</div>
</div>
<p style="font-size: 13px; color: #8c8a84;">If you did not request this email, please disregard it.</p>
`,
    variables: ["customerName", "verificationCode", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "customer_password_reset",
    name: "Password Reset Request",
    description: "Sent when an account password reset is requested.",
    category: "security",
    subject: "Reset your FrashionCart S.A. password",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Password Reset Request</h1>
<p>Hello {{customerName}},</p>
<p>We received a request to reset the password for your FrashionCart S.A. account (<strong>{{email}}</strong>).</p>
<p>Click the button below to choose a new password. For security purposes, this link expires in 60 minutes.</p>
<div style="margin: 20px 0; padding: 14px 18px; background-color: #1a1a1a; border-left: 3px solid #ffb612; font-size: 13px; color: #b5b3ad;">
  If you did not initiate this request, your account remains secure and no action is required.
</div>
`,
    variables: ["customerName", "email", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "customer_password_changed",
    name: "Password Changed Confirmation",
    description: "Sent immediately after a user changes their password.",
    category: "security",
    subject: "Security Notice: Your FrashionCart password was changed",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Security Notice</h1>
<p>Hello {{customerName}},</p>
<p>The password for your FrashionCart account (<strong>{{email}}</strong>) was successfully updated on <strong>{{timestamp}}</strong>.</p>
<p>If you made this change, you may safely ignore this notification. If you did not authorize this change, please contact our emergency security team immediately at <a href="mailto:support@frashioncart.com" style="color: #d4af37;">support@frashioncart.com</a>.</p>
`,
    variables: ["customerName", "email", "timestamp", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "customer_security_alert",
    name: "Account Security Alert",
    description: "Sent when suspicious activity or admin action occurs on an account.",
    category: "security",
    subject: "Security Alert: Important notice regarding your FrashionCart account",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Important Security Alert</h1>
<p>Hello {{customerName}},</p>
<p>An important security event was registered on your FrashionCart account:</p>
<div style="margin: 20px 0; padding: 16px; background-color: #211515; border: 1px solid #6b2424; border-radius: 4px; color: #f2a8a8; font-size: 14px;">
  <strong>Event:</strong> {{alertEvent}}<br>
  <strong>Time:</strong> {{timestamp}}<br>
  <strong>Device / Details:</strong> {{alertDetails}}
</div>
<p>If this was not you, please immediately update your credentials and contact support.</p>
`,
    variables: ["customerName", "alertEvent", "timestamp", "alertDetails", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },

  // --- ORDERS TEMPLATES ---
  {
    id: "order_confirmation",
    name: "Order Confirmation",
    description: "Sent when an order is placed and confirmed in the marketplace.",
    category: "order",
    subject: "Order Confirmed: #{{orderNumber}} — FrashionCart S.A.",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Thank You For Your Order</h1>
<p>Dear {{customerName}},</p>
<p>We are delighted to confirm your order <strong>#{{orderNumber}}</strong> placed on {{orderDate}}.</p>
<div style="margin: 24px 0; padding: 20px; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px;">
  <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #333; padding-bottom: 10px; margin-bottom: 12px;">
    <span style="font-size: 12px; text-transform: uppercase; color: #c5a059; font-weight: 600;">Order Summary</span>
    <span style="font-size: 13px; color: #ffffff; font-weight: 700;">#{{orderNumber}}</span>
  </div>
  <p style="margin: 6px 0; font-size: 14px; color: #d4af37;"><strong>Total Amount:</strong> {{totalAmount}}</p>
  <p style="margin: 6px 0; font-size: 13px; color: #b5b3ad;"><strong>Payment Method:</strong> {{paymentMethod}}</p>
  <p style="margin: 6px 0; font-size: 13px; color: #b5b3ad;"><strong>Delivery Address:</strong> {{shippingAddress}}</p>
  <p style="margin: 6px 0; font-size: 13px; color: #b5b3ad;"><strong>Items:</strong> {{itemCount}} item(s) from independent SA designers</p>
</div>
<p>The designers have been notified and will prepare your bespoke pieces with care. You will receive tracking updates as each shipment is dispatched.</p>
`,
    variables: ["customerName", "orderNumber", "orderDate", "totalAmount", "paymentMethod", "shippingAddress", "itemCount", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "payment_success",
    name: "Payment Confirmation",
    description: "Sent when customer payment is verified via PayFast, Card, or EFT.",
    category: "order",
    subject: "Payment Confirmed for Order #{{orderNumber}} ({{amount}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Payment Successful</h1>
<p>Dear {{customerName}},</p>
<p>We have successfully received and verified your payment of <strong>{{amount}}</strong> for order <strong>#{{orderNumber}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #13241b; border: 1px solid #1f4a33; border-radius: 4px; color: #8de4b3; font-size: 13px;">
  <strong>Payment Status:</strong> Paid in Full<br>
  <strong>Transaction Reference:</strong> {{paymentReference}}<br>
  <strong>Gateway:</strong> {{paymentMethod}}
</div>
<p>An official VAT invoice has been attached to your order record in your account.</p>
`,
    variables: ["customerName", "orderNumber", "amount", "paymentReference", "paymentMethod", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "payment_failed",
    name: "Payment Failure Alert",
    description: "Sent when an electronic payment attempt fails or is declined.",
    category: "order",
    subject: "Payment Issue for Order #{{orderNumber}} — Action Required",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Payment Unsuccessful</h1>
<p>Dear {{customerName}},</p>
<p>We were unable to process your payment for order <strong>#{{orderNumber}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #261515; border: 1px solid #572020; border-radius: 4px; color: #ea9696; font-size: 13px;">
  <strong>Reason:</strong> {{failureReason}}<br>
  <strong>Attempted Amount:</strong> {{amount}}
</div>
<p>Your reserved items will be held for 24 hours. Please click the button below to update your payment method or retry the transaction.</p>
`,
    variables: ["customerName", "orderNumber", "failureReason", "amount", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "order_cancelled",
    name: "Order Cancellation",
    description: "Sent when an order is cancelled.",
    category: "order",
    subject: "Order Cancellation: #{{orderNumber}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Order Cancelled</h1>
<p>Dear {{customerName}},</p>
<p>Your order <strong>#{{orderNumber}}</strong> has been cancelled as requested.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border: 1px solid #333; border-radius: 4px; font-size: 13px;">
  <strong>Reason for cancellation:</strong> {{cancellationReason}}<br>
  <strong>Refund status:</strong> {{refundStatus}}
</div>
<p>If a refund is applicable, it will be credited back to your original payment method within 3–5 business days.</p>
`,
    variables: ["customerName", "orderNumber", "cancellationReason", "refundStatus", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "order_shipped",
    name: "Shipment Notification & Tracking",
    description: "Sent when a seller or admin dispatches items with courier tracking.",
    category: "order",
    subject: "Dispatched: Your FrashionCart Order #{{orderNumber}} is on its way",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Your Order Has Shipped</h1>
<p>Dear {{customerName}},</p>
<p>Great news! Items from your order <strong>#{{orderNumber}}</strong> have been packaged and handed over to our courier partner.</p>
<div style="margin: 24px 0; padding: 20px; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px;">
  <p style="margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #c5a059;">Fulfillment Details</p>
  <p style="margin: 4px 0; font-size: 14px; color: #ffffff;"><strong>Courier:</strong> {{carrier}}</p>
  <p style="margin: 4px 0; font-size: 14px; color: #d4af37;"><strong>Tracking Waybill:</strong> {{trackingNumber}}</p>
  <p style="margin: 4px 0; font-size: 13px; color: #b5b3ad;"><strong>Brand / Designer:</strong> {{brandName}}</p>
</div>
<p>You can track the progress of your parcel online using the link below.</p>
`,
    variables: ["customerName", "orderNumber", "carrier", "trackingNumber", "brandName", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "order_delivered",
    name: "Delivery Confirmation",
    description: "Sent when courier marks the parcel as successfully delivered.",
    category: "order",
    subject: "Delivered: Your FrashionCart parcel #{{orderNumber}} has arrived",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Your Order Has Been Delivered</h1>
<p>Dear {{customerName}},</p>
<p>Our courier has confirmed delivery of your FrashionCart order <strong>#{{orderNumber}}</strong> to <strong>{{shippingAddress}}</strong>.</p>
<p>We hope you love your new pieces! If you have any feedback or would like to review the designer, please visit your account orders page.</p>
`,
    variables: ["customerName", "orderNumber", "shippingAddress", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "return_requested",
    name: "Return Request Received",
    description: "Sent when a customer submits a return or exchange request.",
    category: "order",
    subject: "Return Request Received: Order #{{orderNumber}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Return Request Logged</h1>
<p>Dear {{customerName}},</p>
<p>We have received your return request for item(s) from order <strong>#{{orderNumber}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border: 1px solid #333; border-radius: 4px; font-size: 13px;">
  <strong>Item:</strong> {{productName}} ({{brandName}})<br>
  <strong>Return Reason:</strong> {{returnReason}}<br>
  <strong>Requested Refund Amount:</strong> {{refundAmount}}
</div>
<p>Our concierge quality-assurance team will review your request within 24–48 hours and provide courier pickup instructions.</p>
`,
    variables: ["customerName", "orderNumber", "productName", "brandName", "returnReason", "refundAmount", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "refund_completed",
    name: "Refund Completed",
    description: "Sent when a refund has been issued and processed.",
    category: "order",
    subject: "Refund Issued: Order #{{orderNumber}} ({{amount}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Refund Processed</h1>
<p>Dear {{customerName}},</p>
<p>A refund of <strong>{{amount}}</strong> for order <strong>#{{orderNumber}}</strong> has been processed to your original payment method.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #13241b; border: 1px solid #1f4a33; border-radius: 4px; color: #8de4b3; font-size: 13px;">
  <strong>Refund Amount:</strong> {{amount}}<br>
  <strong>Reference:</strong> {{refundReference}}<br>
  <strong>Estimated Clearance:</strong> 2–4 business days depending on your bank.
</div>
`,
    variables: ["customerName", "orderNumber", "amount", "refundReference", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },

  // --- SELLERS TEMPLATES ---
  {
    id: "seller_app_received",
    name: "Seller Application Received",
    description: "Sent to brand applicants upon submission.",
    category: "seller",
    subject: "Brand Application Received: {{brandName}} — FrashionCart S.A.",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Application Received</h1>
<p>Dear {{applicantName}},</p>
<p>Thank you for applying to partner with <strong>FrashionCart S.A.</strong> as an independent fashion brand representing <strong>{{brandName}}</strong> (Application #{{applicationNumber}}).</p>
<p>Our curation and merchant vetting committee reviews each portfolio for South African craftsmanship, brand authenticity, and production quality. We aim to finalize our review within 2 business days.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border-left: 3px solid #d4af37; font-size: 13px; color: #b5b3ad;">
  You can check your application status at any time in your seller onboarding portal.
</div>
`,
    variables: ["applicantName", "brandName", "applicationNumber", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_app_approved",
    name: "Seller Application Approved",
    description: "Sent when an admin approves a seller application.",
    category: "seller",
    subject: "Welcome to FrashionCart: {{brandName}} is Approved!",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Congratulations! Your Brand is Approved</h1>
<p>Dear {{applicantName}},</p>
<p>We are thrilled to welcome <strong>{{brandName}}</strong> to the FrashionCart S.A. curated marketplace family!</p>
<div style="margin: 24px 0; padding: 20px; background-color: #13241b; border: 1px solid #1f4a33; border-radius: 4px;">
  <p style="margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; color: #8de4b3; font-weight: 600;">Merchant Credentials</p>
  <p style="margin: 4px 0; font-size: 14px; color: #ffffff;"><strong>Brand ID:</strong> {{brandId}}</p>
  <p style="margin: 4px 0; font-size: 14px; color: #ffffff;"><strong>Storefront URL:</strong> https://frashioncart.com/brand/{{brandSlug}}</p>
</div>
<p>You may now access your Merchant Dashboard to upload your collections, configure inventory, and begin selling to fashion lovers nationwide.</p>
`,
    variables: ["applicantName", "brandName", "brandId", "brandSlug", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_app_rejected",
    name: "Seller Application Rejected",
    description: "Sent when an application does not meet current marketplace criteria.",
    category: "seller",
    subject: "Update on your FrashionCart Brand Application ({{brandName}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Application Status Update</h1>
<p>Dear {{applicantName}},</p>
<p>Thank you for your interest in joining FrashionCart S.A. with <strong>{{brandName}}</strong>.</p>
<p>After careful review by our curation team, we regret to inform you that we cannot approve your application at this time.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border: 1px solid #333; border-radius: 4px; font-size: 13px;">
  <strong>Review Feedback:</strong><br>
  {{reason}}
</div>
<p>You may re-apply in the future once the recommended adjustments have been made.</p>
`,
    variables: ["applicantName", "brandName", "reason", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_info_requested",
    name: "Additional Information Requested",
    description: "Sent when an admin needs documents or adjustments from an applicant.",
    category: "seller",
    subject: "Action Required: Additional Information for {{brandName}} Application",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Action Required on Your Application</h1>
<p>Dear {{applicantName}},</p>
<p>Our review team requires additional information to proceed with the verification of <strong>{{brandName}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #261f10; border: 1px solid #57411c; border-radius: 4px; color: #f2c979; font-size: 13px;">
  <strong>Required Action:</strong><br>
  {{actionDetails}}
</div>
<p>Please log in to your application portal to upload the requested materials.</p>
`,
    variables: ["applicantName", "brandName", "actionDetails", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_new_order",
    name: "New Order for Seller",
    description: "Sent to a designer when a customer purchases their pieces.",
    category: "seller",
    subject: "New Order Received for {{brandName}}: #{{orderNumber}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">New Customer Order</h1>
<p>Hello {{sellerName}},</p>
<p>You have received a new order for <strong>{{brandName}}</strong> pieces!</p>
<div style="margin: 24px 0; padding: 20px; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px;">
  <p style="margin: 4px 0; font-size: 14px; color: #ffffff;"><strong>Order Number:</strong> #{{orderNumber}}</p>
  <p style="margin: 4px 0; font-size: 14px; color: #d4af37;"><strong>Your Net Earning:</strong> {{sellerEarnings}}</p>
  <p style="margin: 4px 0; font-size: 13px; color: #b5b3ad;"><strong>Items to Fulfill:</strong> {{itemDetails}}</p>
</div>
<p>Please pack the items and prepare for courier collection within 48 hours.</p>
`,
    variables: ["sellerName", "brandName", "orderNumber", "sellerEarnings", "itemDetails", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_fulfillment_reminder",
    name: "Fulfillment Reminder",
    description: "Sent when an order has been awaiting dispatch for over 48 hours.",
    category: "seller",
    subject: "Fulfillment Reminder: Order #{{orderNumber}} Awaiting Dispatch",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Fulfillment Reminder</h1>
<p>Hello {{sellerName}},</p>
<p>This is a polite reminder that order <strong>#{{orderNumber}}</strong> for <strong>{{brandName}}</strong> is awaiting courier dispatch.</p>
<p>Prompt dispatch ensures high merchant ratings and keeps your brand featured prominently across FrashionCart.</p>
`,
    variables: ["sellerName", "brandName", "orderNumber", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },

  // --- ADMIN ALERTS TEMPLATES ---
  {
    id: "admin_new_seller_app",
    name: "Admin Alert: New Seller Application",
    description: "Sent to admin team when a new brand submits an onboarding application.",
    category: "admin",
    subject: "Admin Alert: New Brand Application ({{brandName}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">New Brand Application</h1>
<p>Admin Team,</p>
<p>A new designer has applied for merchant onboarding on FrashionCart S.A.:</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border: 1px solid #333; border-radius: 4px; font-size: 13px;">
  <strong>Brand Name:</strong> {{brandName}}<br>
  <strong>Applicant:</strong> {{applicantName}} ({{applicantEmail}})<br>
  <strong>Location:</strong> {{brandLocation}}<br>
  <strong>Application No:</strong> {{applicationNumber}}
</div>
<p>Please review the submitted portfolio and CIPC documentation in the Admin Dashboard.</p>
`,
    variables: ["brandName", "applicantName", "applicantEmail", "brandLocation", "applicationNumber", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "admin_payment_failure",
    name: "Admin Alert: Payment Failure",
    description: "Sent to admin team when high-value payment transaction fails.",
    category: "admin",
    subject: "Admin Alert: Payment Failure on Order #{{orderNumber}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Payment Failure Alert</h1>
<p>Admin Team,</p>
<p>A payment failure was recorded on order <strong>#{{orderNumber}}</strong>:</p>
<div style="margin: 20px 0; padding: 16px; background-color: #261515; border: 1px solid #572020; border-radius: 4px; color: #ea9696; font-size: 13px;">
  <strong>Customer:</strong> {{customerName}} ({{customerEmail}})<br>
  <strong>Amount:</strong> {{amount}}<br>
  <strong>Gateway Error:</strong> {{errorMessage}}
</div>
`,
    variables: ["orderNumber", "customerName", "customerEmail", "amount", "errorMessage", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "admin_support_escalated",
    name: "Admin Alert: Support Escalation",
    description: "Sent to admin team when a customer dispute or ticket is escalated.",
    category: "admin",
    subject: "Admin Alert: Support Ticket Escalated (#{{ticketId}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Support Ticket Escalation</h1>
<p>Admin Team,</p>
<p>Ticket <strong>#{{ticketId}}</strong> requires senior administrative intervention:</p>
<div style="margin: 20px 0; padding: 16px; background-color: #261f10; border: 1px solid #57411c; border-radius: 4px; color: #f2c979; font-size: 13px;">
  <strong>Subject:</strong> {{ticketSubject}}<br>
  <strong>User:</strong> {{userName}} ({{userEmail}})<br>
  <strong>Priority:</strong> High / Urgent
</div>
`,
    variables: ["ticketId", "ticketSubject", "userName", "userEmail", "actionUrl"],
    version: 1,
    updatedAt: "2026-10-11T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "order_status_update",
    name: "Order Status Update",
    description: "Sent when an order progresses through confirmation or atelier processing.",
    category: "order",
    subject: "Order #{{orderNumber}} Status: {{orderStatus}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Order Status Updated</h1>
<p>Dear {{customerName}},</p>
<p>Your FrashionCart order <strong>#{{orderNumber}}</strong> has been updated to status <strong>{{orderStatus}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border: 1px solid #2e2e2e; border-radius: 4px; font-size: 13px; color: #b5b3ad;">
  {{actionDetails}}
</div>
`,
    variables: ["customerName", "orderNumber", "orderStatus", "actionDetails", "actionUrl"],
    version: 1,
    updatedAt: "2026-12-30T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_product_moderation",
    name: "Product Moderation Decision",
    description: "Sent to a seller when an administrator approves, rejects, or suspends a listing.",
    category: "seller",
    subject: "Listing {{moderationStatus}}: {{productName}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Product Moderation Update</h1>
<p>Dear {{applicantName}},</p>
<p>Your marketplace listing <strong>{{productName}}</strong> under <strong>{{brandName}}</strong> has been marked <strong>{{moderationStatus}}</strong> by Marketplace Governance.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #1a1a1a; border-left: 3px solid #d4af37; font-size: 13px; color: #e2e0da;">
  <strong>Review Notes:</strong> {{actionDetails}}
</div>
`,
    variables: ["applicantName", "brandName", "productName", "moderationStatus", "actionDetails", "actionUrl"],
    version: 1,
    updatedAt: "2026-12-30T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "seller_suspended",
    name: "Seller Account Status Notice",
    description: "Sent to a seller when their storefront is suspended or reactivated.",
    category: "seller",
    subject: "Account Governance Notice: {{brandName}} ({{sellerStatus}})",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Storefront Governance Notice</h1>
<p>Dear {{applicantName}},</p>
<p>The FrashionCart seller account for <strong>{{brandName}}</strong> is now <strong>{{sellerStatus}}</strong> as of <strong>{{timestamp}}</strong>.</p>
<div style="margin: 20px 0; padding: 16px; background-color: #241414; border: 1px solid #4a2323; border-radius: 4px; font-size: 13px; color: #f4c7c7;">
  <strong>Details:</strong> {{actionDetails}}
</div>
<p>Contact <a href="mailto:frashioncart@frashioncart.com" style="color: #d4af37;">frashioncart@frashioncart.com</a> for compliance assistance.</p>
`,
    variables: ["applicantName", "brandName", "sellerStatus", "actionDetails", "timestamp", "actionUrl"],
    version: 1,
    updatedAt: "2026-12-30T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
  {
    id: "admin_security_alert",
    name: "Admin Alert: Security & System Event",
    description: "Sent to marketplace administrators on repeated login failures, suspensions, or system errors.",
    category: "admin",
    subject: "Security Alert: {{eventTitle}}",
    defaultBody: `
<h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; color: #ffffff; margin-top: 0; margin-bottom: 16px;">Administrator Security Alert</h1>
<p>Operations &amp; Security Team,</p>
<p>A critical security or system event occurred at <strong>{{timestamp}}</strong>:</p>
<div style="margin: 20px 0; padding: 16px; background-color: #241414; border: 1px solid #592626; border-radius: 4px; color: #f2aaaa; font-size: 13px;">
  <strong>Event:</strong> {{eventTitle}}<br>
  <strong>Details:</strong> {{actionDetails}}
</div>
`,
    variables: ["eventTitle", "actionDetails", "timestamp", "actionUrl"],
    version: 1,
    updatedAt: "2026-12-30T00:00:00.000Z",
    updatedBy: "System",
    isSystem: true,
  },
];

/**
 * Safely renders an email template by interpolating variables, escaping HTML values,
 * and wrapping with the FrashionCart luxury branded layout.
 */
export function renderEmailTemplate(
  template: EmailTemplateDefinition,
  variables: TemplateVariables,
): { subject: string; html: string; text: string } {
  let subject = template.subject;
  let body = template.defaultBody;

  for (const [key, value] of Object.entries(variables)) {
    const rawVal = value != null ? String(value) : "";
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    
    // In subject: plain text replacement (sanitizing newlines to prevent header injection)
    const cleanSubjectVal = rawVal.replace(/[\r\n]+/g, " ").trim();
    subject = subject.replace(regex, cleanSubjectVal);

    // In body: safe HTML escaped replacement
    const cleanHtmlVal = escapeHtml(rawVal);
    body = body.replace(regex, cleanHtmlVal);
  }

  // Remove any remaining unresolved placeholders
  subject = subject.replace(/{{\s*[\w.-]+\s*}}/g, "");
  body = body.replace(/{{\s*[\w.-]+\s*}}/g, "");

  const ctaUrl = typeof variables.actionUrl === "string" && variables.actionUrl ? variables.actionUrl : undefined;
  const ctaText = ctaUrl ? "View Details" : undefined;

  const html = renderBrandedEmailHtml({
    title: subject,
    contentHtml: body,
    ctaText,
    ctaUrl,
  });

  // Simple clean plain text version
  const text = body
    .replace(/<style[^>]*>.*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return { subject, html, text };
}
