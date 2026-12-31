export type EmailStatus =
  | "requested"
  | "accepted"
  | "delivered"
  | "bounced"
  | "failed"
  | "complained";

export type EmailCategory =
  | "customer"
  | "order"
  | "seller"
  | "admin"
  | "security"
  | "custom";

export type EmailDeliveryEvent = {
  id: string;
  type:
    | "email.requested"
    | "email.sent"
    | "email.delivered"
    | "email.delivery_delayed"
    | "email.bounced"
    | "email.complained"
    | "email.failed";
  timestamp: string;
  details?: string;
  providerEventId?: string;
  rawData?: Record<string, unknown>;
};

export type EmailRecord = {
  id: string;
  providerMessageId?: string;
  to: string;
  toName?: string;
  from: string;
  replyTo: string;
  subject: string;
  html: string;
  text?: string;
  templateId?: string;
  templateName?: string;
  category: EmailCategory;
  status: EmailStatus;
  failureReason?: string;
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
  createdAt: string;
  deliveredAt?: string;
  bouncedAt?: string;
  events: EmailDeliveryEvent[];
  retriesCount?: number;
  isTest?: boolean;
};

export type EmailTemplateDefinition = {
  id: string;
  name: string;
  description: string;
  category: EmailCategory;
  subject: string;
  defaultBody: string;
  variables: string[];
  version: number;
  updatedAt: string;
  updatedBy: string;
  isSystem?: boolean;
};

export type EmailProviderName = "GoogleWorkspace" | "Resend" | "Hostinger";

export type EmailSettingsDiagnostic = {
  provider: EmailProviderName;
  sendingDomain: string;
  senderEmail: string;
  replyToEmail: string;
  isApiKeyConfigured: boolean;
  connectionStatus: "working" | "failed" | "not_tested";
  webhookStatus: "configured" | "not_configured" | "verified";
  lastTestedAt?: string;
  lastSuccessfulSend?: string;
  lastError?: string;
  googleWorkspaceSmtpHost?: string;
  googleWorkspaceSmtpPort?: number;
  googleWorkspaceWebmailUrl?: string;
  hostingerSmtpHost?: string;
  hostingerSmtpPort?: number;
  hostingerImapHost?: string;
  hostingerWebmailUrl?: string;
};
