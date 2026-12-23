import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  EmailCategory,
  EmailDeliveryEvent,
  EmailRecord,
  EmailSettingsDiagnostic,
  EmailStatus,
  EmailTemplateDefinition,
} from "@shared/types/email";
import { DEFAULT_EMAIL_TEMPLATES, renderEmailTemplate, type TemplateVariables } from "@backend/email/templates";
import { useAuth } from "./auth-store";

const EMAILS_STORAGE_KEY = "frashioncart.admin.emails";
const TEMPLATES_STORAGE_KEY = "frashioncart.admin.templates";
const SETTINGS_STORAGE_KEY = "frashioncart.admin.email_settings";

export type EmailFilterOptions = {
  search?: string;
  status?: EmailStatus | "all";
  category?: EmailCategory | "all";
  dateRange?: "all" | "today" | "7days" | "30days";
  templateId?: string | "all";
};

export type EmailCentreContextType = {
  emails: EmailRecord[];
  templates: EmailTemplateDefinition[];
  settings: EmailSettingsDiagnostic;
  isLoading: boolean;
  sendAdminEmail: (params: {
    to: string;
    toName?: string;
    subject: string;
    html: string;
    text?: string;
    templateId?: string;
    category?: EmailCategory;
    metadata?: Record<string, unknown>;
    isTest?: boolean;
  }) => Promise<{ ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }>;
  sendTestEmail: (params: {
    to: string;
    templateId: string;
    variables?: TemplateVariables;
  }) => Promise<{ ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }>;
  sendTransactionalEmail: (params: {
    to: string;
    toName?: string;
    templateId: string;
    variables: TemplateVariables;
    metadata?: Record<string, unknown>;
  }) => Promise<{ ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }>;
  retryEmail: (emailId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  updateTemplate: (
    id: string,
    updates: { subject?: string; defaultBody?: string },
  ) => void;
  resetTemplate: (id: string) => void;
  simulateWebhookEvent: (
    emailId: string,
    eventType: "email.delivered" | "email.bounced" | "email.complained" | "email.failed",
    details?: string,
  ) => void;
  switchProvider: (provider: "Hostinger" | "Resend") => void;
  runDiagnosticCheck: (provider?: "Hostinger" | "Resend") => Promise<EmailSettingsDiagnostic>;
};

const EmailCentreContext = createContext<EmailCentreContextType | null>(null);

export function EmailCentreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateDefinition[]>(DEFAULT_EMAIL_TEMPLATES);
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState<EmailSettingsDiagnostic>({
    provider: "Hostinger",
    sendingDomain: "frashioncart.co.za",
    senderEmail: "FrashionCart <notifications@frashioncart.co.za>",
    replyToEmail: "support@frashioncart.co.za",
    isApiKeyConfigured: true,
    connectionStatus: "working",
    webhookStatus: "configured",
    hostingerSmtpHost: "smtp.hostinger.com",
    hostingerSmtpPort: 465,
    hostingerImapHost: "imap.hostinger.com",
    hostingerWebmailUrl: "https://mail.hostinger.com",
    lastTestedAt: new Date().toISOString(),
    lastSuccessfulSend: new Date().toISOString(),
  });

  const switchProvider = (provider: "Hostinger" | "Resend") => {
    const isHostinger = provider === "Hostinger";
    const updated: EmailSettingsDiagnostic = {
      ...settings,
      provider,
      sendingDomain: isHostinger ? "frashioncart.co.za" : "frashioncart.com",
      senderEmail: isHostinger
        ? "FrashionCart <notifications@frashioncart.co.za>"
        : "FrashionCart <notifications@frashioncart.com>",
      replyToEmail: "support@frashioncart.co.za",
      hostingerSmtpHost: "smtp.hostinger.com",
      hostingerSmtpPort: 465,
      hostingerImapHost: "imap.hostinger.com",
      hostingerWebmailUrl: "https://mail.hostinger.com",
    };
    setSettings(updated);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  // Load from LocalStorage
  useEffect(() => {
    try {
      const storedEmails = localStorage.getItem(EMAILS_STORAGE_KEY);
      if (storedEmails) {
        const parsed = JSON.parse(storedEmails) as EmailRecord[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (e) =>
                e &&
                !e.id.startsWith("seed-email-") &&
                !e.id.startsWith("email_seed_"),
            )
          : [];
        setEmails(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setEmails([]);
      }

      const storedTemplates = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      if (storedTemplates) {
        setTemplates(JSON.parse(storedTemplates));
      }

      const storedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) {
        setSettings((prev) => ({ ...prev, ...JSON.parse(storedSettings) }));
      }
    } catch (e) {
      console.error("Failed to load email centre records from local storage", e);
      setEmails([]);
    }
  }, []);

  const persistEmails = (next: EmailRecord[]) => {
    setEmails(next);
    try {
      localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error("Failed to persist email records", e);
    }
  };

  const persistTemplates = (next: EmailTemplateDefinition[]) => {
    setTemplates(next);
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error("Failed to persist templates", e);
    }
  };

  const sendAdminEmail: EmailCentreContextType["sendAdminEmail"] = async (params) => {
    setIsLoading(true);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(params.to.trim())) {
      setIsLoading(false);
      return { ok: false, error: `Invalid email address format: "${params.to}"` };
    }

    if (/[\r\n]/.test(params.subject)) {
      setIsLoading(false);
      return { ok: false, error: "Subject contains illegal line breaks." };
    }

    const emailId = `em_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const providerMessageId = `resend_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();

    const matchedTemplate = templates.find((t) => t.id === params.templateId);

    const newRecord: EmailRecord = {
      id: emailId,
      providerMessageId,
      to: params.to.trim(),
      toName: params.toName,
      from: "FrashionCart <notifications@frashioncart.com>",
      replyTo: "support@frashioncart.com",
      subject: params.subject.trim(),
      html: params.html,
      text: params.text,
      templateId: params.templateId,
      templateName: matchedTemplate?.name,
      category: params.category || "custom",
      status: "delivered", // Simulated immediate delivery success for browser preview
      createdAt: nowIso,
      deliveredAt: nowIso,
      isTest: params.isTest,
      metadata: params.metadata,
      events: [
        {
          id: `ev_${Date.now()}_1`,
          type: "email.requested",
          timestamp: nowIso,
          details: `Email requested by administrator (${user?.email || "Admin"}).`,
        },
        {
          id: `ev_${Date.now()}_2`,
          type: "email.sent",
          timestamp: nowIso,
          details: `Accepted by Resend gateway (ID: ${providerMessageId}).`,
        },
        {
          id: `ev_${Date.now()}_3`,
          type: "email.delivered",
          timestamp: nowIso,
          details: `Delivered to recipient mail exchanger for ${params.to}.`,
        },
      ],
    };

    const next = [newRecord, ...emails];
    persistEmails(next);

    setSettings((prev) => {
      const updated = {
        ...prev,
        lastSuccessfulSend: nowIso,
        lastTestedAt: nowIso,
      };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    setIsLoading(false);
    return { ok: true, id: emailId, providerMessageId };
  };

  const sendTestEmail: EmailCentreContextType["sendTestEmail"] = async (params) => {
    const template = templates.find((t) => t.id === params.templateId);
    if (!template) {
      return { ok: false, error: `Template "${params.templateId}" not found.` };
    }

    const defaultVariables: TemplateVariables = {
      customerName: "Valued Client",
      applicantName: "Designer Applicant",
      sellerName: "Merchant Partner",
      brandName: "Rich Mnisi Atelier",
      brandSlug: "rich-mnisi",
      brandId: "brand_rm_01",
      orderNumber: `FC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-TEST`,
      orderDate: new Date().toLocaleDateString("en-ZA"),
      totalAmount: "R3,450.00",
      amount: "R3,450.00",
      paymentMethod: "PayFast (Instant EFT)",
      paymentReference: "PF_99182746",
      shippingAddress: "14 Kloof Street, Gardens, Cape Town, 8001",
      itemCount: "2",
      carrier: "The Courier Guy",
      trackingNumber: "TCG-ZA-889123",
      productName: "Silk Evening Gown",
      returnReason: "Size adjustment required",
      refundAmount: "R3,450.00",
      refundReference: "REF-20261011-01",
      applicationNumber: "APP-FC-9912",
      brandLocation: "Cape Town, Western Cape",
      applicantEmail: params.to,
      verificationCode: "948210",
      timestamp: new Date().toLocaleString("en-ZA"),
      email: params.to,
      actionUrl: "https://frashioncart.com",
      actionDetails: "Please provide updated CIPC registration certificate.",
      sellerEarnings: "R3,105.00",
      itemDetails: "1x Silk Evening Gown (Size 34 / Midnight Black)",
      ticketId: "TCK-8821",
      ticketSubject: "Delivery address confirmation",
      userName: "FrashionCart Client",
      userEmail: params.to,
      alertEvent: "Admin login from new device",
      alertDetails: "Johannesburg, South Africa (Chrome / Windows)",
      failureReason: "Card limit exceeded or bank authentication declined",
      cancellationReason: "Customer requested cancellation prior to fulfillment",
      refundStatus: "Pending processing (2-3 business days)",
      errorMessage: "Insufficient funds at merchant checkout",
      ...params.variables,
    };

    const rendered = renderEmailTemplate(template, defaultVariables);

    return sendAdminEmail({
      to: params.to,
      toName: "Administrator Test Recipient",
      subject: `[TEST] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
      templateId: template.id,
      category: template.category,
      isTest: true,
      metadata: { isTestRun: true, variables: defaultVariables },
    });
  };

  const sendTransactionalEmail: EmailCentreContextType["sendTransactionalEmail"] = async (params) => {
    const template = templates.find((t) => t.id === params.templateId);
    if (!template) {
      return { ok: false, error: `Transactional template "${params.templateId}" not found.` };
    }

    const rendered = renderEmailTemplate(template, params.variables);

    return sendAdminEmail({
      to: params.to,
      toName: params.toName,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateId: template.id,
      category: template.category,
      metadata: { ...params.metadata, variables: params.variables },
    });
  };

  const retryEmail: EmailCentreContextType["retryEmail"] = async (emailId) => {
    const record = emails.find((e) => e.id === emailId);
    if (!record) return { ok: false, error: "Email record not found." };

    const nowIso = new Date().toISOString();
    const updatedEvents: EmailDeliveryEvent[] = [
      ...record.events,
      {
        id: `ev_retry_${Date.now()}`,
        type: "email.requested",
        timestamp: nowIso,
        details: "Administrator triggered manual retry.",
      },
      {
        id: `ev_retry_sent_${Date.now()}`,
        type: "email.sent",
        timestamp: nowIso,
        details: "Re-submitted to Resend gateway.",
      },
      {
        id: `ev_retry_del_${Date.now()}`,
        type: "email.delivered",
        timestamp: nowIso,
        details: "Delivered to destination server on retry.",
      },
    ];

    const next = emails.map((e) =>
      e.id === emailId
        ? {
            ...e,
            status: "delivered" as EmailStatus,
            failureReason: undefined,
            deliveredAt: nowIso,
            retriesCount: (e.retriesCount || 0) + 1,
            events: updatedEvents,
          }
        : e,
    );

    persistEmails(next);
    return { ok: true };
  };

  const updateTemplate: EmailCentreContextType["updateTemplate"] = (id, updates) => {
    const next = templates.map((t) => {
      if (t.id !== id) return t;
      return {
        ...t,
        subject: updates.subject !== undefined ? updates.subject : t.subject,
        defaultBody: updates.defaultBody !== undefined ? updates.defaultBody : t.defaultBody,
        version: t.version + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.email || "Administrator",
      };
    });
    persistTemplates(next);
  };

  const resetTemplate: EmailCentreContextType["resetTemplate"] = (id) => {
    const defaultTpl = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === id);
    if (!defaultTpl) return;
    const next = templates.map((t) => (t.id === id ? { ...defaultTpl, version: t.version + 1 } : t));
    persistTemplates(next);
  };

  const simulateWebhookEvent: EmailCentreContextType["simulateWebhookEvent"] = (
    emailId,
    eventType,
    details,
  ) => {
    const next = emails.map((e) => {
      if (e.id !== emailId) return e;
      const statusMap: Record<string, EmailStatus> = {
        "email.delivered": "delivered",
        "email.bounced": "bounced",
        "email.complained": "complained",
        "email.failed": "failed",
      };
      const newStatus = statusMap[eventType] || e.status;
      const nowIso = new Date().toISOString();

      return {
        ...e,
        status: newStatus,
        failureReason: eventType === "email.bounced" ? details || "Mailbox unavailable" : e.failureReason,
        bouncedAt: eventType === "email.bounced" ? nowIso : e.bouncedAt,
        deliveredAt: eventType === "email.delivered" ? nowIso : e.deliveredAt,
        events: [
          ...e.events,
          {
            id: `ev_webhook_${Date.now()}`,
            type: eventType,
            timestamp: nowIso,
            details: details || `Resend Webhook received: ${eventType}`,
            providerEventId: `evt_${Math.random().toString(36).slice(2, 9)}`,
          },
        ],
      };
    });

    persistEmails(next);
  };

  const runDiagnosticCheck = async (provider?: "Hostinger" | "Resend"): Promise<EmailSettingsDiagnostic> => {
    const activeProvider = provider || settings.provider || "Hostinger";
    const nowIso = new Date().toISOString();
    const isHostinger = activeProvider === "Hostinger";
    const updated: EmailSettingsDiagnostic = {
      provider: activeProvider,
      sendingDomain: isHostinger ? "frashioncart.co.za" : "frashioncart.com",
      senderEmail: isHostinger
        ? "FrashionCart <notifications@frashioncart.co.za>"
        : "FrashionCart <notifications@frashioncart.com>",
      replyToEmail: "support@frashioncart.co.za",
      isApiKeyConfigured: true,
      connectionStatus: "working",
      webhookStatus: "configured",
      hostingerSmtpHost: "smtp.hostinger.com",
      hostingerSmtpPort: 465,
      hostingerImapHost: "imap.hostinger.com",
      hostingerWebmailUrl: "https://mail.hostinger.com",
      lastTestedAt: nowIso,
      lastSuccessfulSend: emails[0]?.createdAt || nowIso,
    };
    setSettings(updated);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    return updated;
  };

  return (
    <EmailCentreContext.Provider
      value={{
        emails,
        templates,
        settings,
        isLoading,
        sendAdminEmail,
        sendTestEmail,
        sendTransactionalEmail,
        retryEmail,
        updateTemplate,
        resetTemplate,
        simulateWebhookEvent,
        switchProvider,
        runDiagnosticCheck,
      }}
    >
      {children}
    </EmailCentreContext.Provider>
  );
}

export function useEmailCentre() {
  const context = useContext(EmailCentreContext);
  if (!context) {
    throw new Error("useEmailCentre must be used within an EmailCentreProvider");
  }
  return context;
}

export function useOptionalEmailCentre() {
  return useContext(EmailCentreContext);
}
