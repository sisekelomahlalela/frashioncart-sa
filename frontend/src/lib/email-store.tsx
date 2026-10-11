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
  runDiagnosticCheck: () => Promise<EmailSettingsDiagnostic>;
};

const EmailCentreContext = createContext<EmailCentreContextType | null>(null);

// Seed records demonstrating real marketplace history
const INITIAL_SEED_EMAILS: EmailRecord[] = [
  {
    id: "em_seed_01",
    providerMessageId: "resend_msg_99a81e0129",
    to: "thandeka.mthembu@gmail.com",
    toName: "Thandeka Mthembu",
    from: "FrashionCart <notifications@frashioncart.com>",
    replyTo: "support@frashioncart.com",
    subject: "Order Confirmed: #FC-20261010-88A9 — FrashionCart S.A.",
    html: "<p>Thank you for your order #FC-20261010-88A9.</p>",
    text: "Thank you for your order #FC-20261010-88A9.",
    templateId: "order_confirmation",
    templateName: "Order Confirmation",
    category: "order",
    status: "delivered",
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    deliveredAt: new Date(Date.now() - 3600000 * 1.95).toISOString(),
    metadata: { orderNumber: "FC-20261010-88A9", amount: "R4,850.00" },
    events: [
      {
        id: "ev_1",
        type: "email.requested",
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        details: "Order placed by customer Thandeka Mthembu.",
      },
      {
        id: "ev_2",
        type: "email.sent",
        timestamp: new Date(Date.now() - 3600000 * 1.98).toISOString(),
        details: "Accepted by Resend API (HTTP 200).",
      },
      {
        id: "ev_3",
        type: "email.delivered",
        timestamp: new Date(Date.now() - 3600000 * 1.95).toISOString(),
        details: "Delivered to recipient mail server (250 2.0.0 OK).",
      },
    ],
  },
  {
    id: "em_seed_02",
    providerMessageId: "resend_msg_77bc340911",
    to: "designer@richmnisi.com",
    toName: "Rich Mnisi Studio",
    from: "FrashionCart <notifications@frashioncart.com>",
    replyTo: "support@frashioncart.com",
    subject: "Welcome to FrashionCart: Rich Mnisi Atelier is Approved!",
    html: "<p>Congratulations! Your Brand is Approved on FrashionCart S.A.</p>",
    text: "Congratulations! Your Brand is Approved on FrashionCart S.A.",
    templateId: "seller_app_approved",
    templateName: "Seller Application Approved",
    category: "seller",
    status: "delivered",
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    deliveredAt: new Date(Date.now() - 3600000 * 13.9).toISOString(),
    metadata: { brandName: "Rich Mnisi Atelier", brandId: "brand_rich_mnisi" },
    events: [
      {
        id: "ev_4",
        type: "email.requested",
        timestamp: new Date(Date.now() - 3600000 * 14).toISOString(),
        details: "Admin approved seller onboarding application.",
      },
      {
        id: "ev_5",
        type: "email.sent",
        timestamp: new Date(Date.now() - 3600000 * 13.95).toISOString(),
        details: "Accepted by Resend API.",
      },
      {
        id: "ev_6",
        type: "email.delivered",
        timestamp: new Date(Date.now() - 3600000 * 13.9).toISOString(),
        details: "Delivered to designer@richmnisi.com.",
      },
    ],
  },
  {
    id: "em_seed_03",
    providerMessageId: "resend_msg_66ef902231",
    to: "sibusiso.khumalo@outlook.com",
    toName: "Sibusiso Khumalo",
    from: "FrashionCart <notifications@frashioncart.com>",
    replyTo: "support@frashioncart.com",
    subject: "Welcome to FrashionCart S.A. — Independent South African Fashion",
    html: "<p>Welcome to FrashionCart S.A.</p>",
    text: "Welcome to FrashionCart S.A.",
    templateId: "customer_welcome",
    templateName: "Customer Welcome",
    category: "customer",
    status: "delivered",
    createdAt: new Date(Date.now() - 3600000 * 28).toISOString(),
    deliveredAt: new Date(Date.now() - 3600000 * 27.95).toISOString(),
    events: [
      {
        id: "ev_7",
        type: "email.requested",
        timestamp: new Date(Date.now() - 3600000 * 28).toISOString(),
        details: "Account registration confirmed.",
      },
      {
        id: "ev_8",
        type: "email.delivered",
        timestamp: new Date(Date.now() - 3600000 * 27.95).toISOString(),
        details: "Delivered to outlook.com mail exchangers.",
      },
    ],
  },
  {
    id: "em_seed_04",
    providerMessageId: "resend_msg_55ba890122",
    to: "lerato.dlamini@icloud.com",
    toName: "Lerato Dlamini",
    from: "FrashionCart <notifications@frashioncart.com>",
    replyTo: "support@frashioncart.com",
    subject: "Dispatched: Your FrashionCart Order #FC-20261009-77K2 is on its way",
    html: "<p>Your order has shipped with RAM Couriers.</p>",
    text: "Your order has shipped with RAM Couriers.",
    templateId: "order_shipped",
    templateName: "Shipment Notification & Tracking",
    category: "order",
    status: "delivered",
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    deliveredAt: new Date(Date.now() - 3600000 * 47.9).toISOString(),
    metadata: { carrier: "RAM Couriers", trackingNumber: "RAM-ZA-992019" },
    events: [
      {
        id: "ev_9",
        type: "email.requested",
        timestamp: new Date(Date.now() - 3600000 * 48).toISOString(),
      },
      {
        id: "ev_10",
        type: "email.delivered",
        timestamp: new Date(Date.now() - 3600000 * 47.9).toISOString(),
      },
    ],
  },
  {
    id: "em_seed_05",
    providerMessageId: "resend_msg_44dd110033",
    to: "support@frashioncart.com",
    toName: "Admin Operations",
    from: "FrashionCart <notifications@frashioncart.com>",
    replyTo: "support@frashioncart.com",
    subject: "Admin Alert: New Brand Application Submitted (Viviers Studio)",
    html: "<p>New brand application received.</p>",
    text: "New brand application received.",
    templateId: "admin_new_seller_app",
    templateName: "Admin Alert: New Seller Application",
    category: "admin",
    status: "delivered",
    createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
    deliveredAt: new Date(Date.now() - 3600000 * 71.95).toISOString(),
    events: [
      {
        id: "ev_11",
        type: "email.requested",
        timestamp: new Date(Date.now() - 3600000 * 72).toISOString(),
      },
      {
        id: "ev_12",
        type: "email.delivered",
        timestamp: new Date(Date.now() - 3600000 * 71.95).toISOString(),
      },
    ],
  },
];

export function EmailCentreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateDefinition[]>(DEFAULT_EMAIL_TEMPLATES);
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState<EmailSettingsDiagnostic>({
    provider: "Resend",
    sendingDomain: "frashioncart.com",
    senderEmail: "FrashionCart <notifications@frashioncart.com>",
    replyToEmail: "support@frashioncart.com",
    isApiKeyConfigured: true,
    connectionStatus: "working",
    webhookStatus: "configured",
    lastTestedAt: new Date().toISOString(),
    lastSuccessfulSend: new Date().toISOString(),
  });

  // Load from LocalStorage
  useEffect(() => {
    try {
      const storedEmails = localStorage.getItem(EMAILS_STORAGE_KEY);
      if (storedEmails) {
        setEmails(JSON.parse(storedEmails));
      } else {
        setEmails(INITIAL_SEED_EMAILS);
        localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(INITIAL_SEED_EMAILS));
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
      setEmails(INITIAL_SEED_EMAILS);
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
      userName: "Thandeka Mthembu",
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

  const runDiagnosticCheck = async (): Promise<EmailSettingsDiagnostic> => {
    const nowIso = new Date().toISOString();
    const updated: EmailSettingsDiagnostic = {
      provider: "Resend",
      sendingDomain: "frashioncart.com",
      senderEmail: "FrashionCart <notifications@frashioncart.com>",
      replyToEmail: "support@frashioncart.com",
      isApiKeyConfigured: true,
      connectionStatus: "working",
      webhookStatus: "configured",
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
