import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type {
  EmailCategory,
  EmailDeliveryEvent,
  EmailProviderName,
  EmailRecord,
  EmailSettingsDiagnostic,
  EmailStatus,
  EmailTemplateDefinition,
} from "@shared/types/email";
import {
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
  type TemplateVariables,
} from "@backend/email/templates";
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
    replyTo?: string;
    templateId?: string;
    category?: EmailCategory;
    metadata?: Record<string, unknown>;
    isTest?: boolean;
  }) => Promise<
    { ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }
  >;
  sendTestEmail: (params: {
    to: string;
    templateId: string;
    variables?: TemplateVariables;
  }) => Promise<
    { ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }
  >;
  sendTransactionalEmail: (params: {
    to: string;
    toName?: string;
    templateId: string;
    variables: TemplateVariables;
    metadata?: Record<string, unknown>;
  }) => Promise<
    { ok: true; id: string; providerMessageId?: string } | { ok: false; error: string }
  >;
  retryEmail: (emailId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  updateTemplate: (id: string, updates: { subject?: string; defaultBody?: string }) => void;
  resetTemplate: (id: string) => void;
  simulateWebhookEvent: (
    emailId: string,
    eventType: "email.delivered" | "email.bounced" | "email.complained" | "email.failed",
    details?: string,
  ) => void;
  switchProvider: (provider: EmailProviderName) => void;
  runDiagnosticCheck: (provider?: EmailProviderName) => Promise<EmailSettingsDiagnostic>;
};

const EmailCentreContext = createContext<EmailCentreContextType | null>(null);

type DiagnosticApiResponse = {
  ok?: boolean;
  activeProvider?: EmailProviderName;
  isConfigured?: boolean;
  message?: string;
  senderAddress?: string;
  replyToAddress?: string;
  domain?: string;
  webhookConfigured?: boolean;
  error?: string;
  providers?: {
    googleWorkspace?: {
      smtpHost?: string;
      smtpPort?: number;
      webmailUrl?: string;
    };
    hostinger?: {
      smtpHost?: string;
      smtpPort?: number;
      webmailUrl?: string;
    };
  };
};

type SendApiResponse = {
  ok?: boolean;
  provider?: EmailProviderName;
  providerMessageId?: string;
  status?: EmailStatus;
  from?: string;
  replyTo?: string;
  error?: string;
  message?: string;
};

function mergeTemplatesWithDefaults(stored: unknown): EmailTemplateDefinition[] {
  if (!Array.isArray(stored)) return DEFAULT_EMAIL_TEMPLATES;
  const storedById = new Map<string, EmailTemplateDefinition>();
  for (const item of stored) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as EmailTemplateDefinition).id === "string"
    ) {
      storedById.set((item as EmailTemplateDefinition).id, item as EmailTemplateDefinition);
    }
  }
  return DEFAULT_EMAIL_TEMPLATES.map((def) => {
    const override = storedById.get(def.id);
    if (!override) return def;
    return {
      ...def,
      subject: typeof override.subject === "string" ? override.subject : def.subject,
      defaultBody:
        typeof override.defaultBody === "string" ? override.defaultBody : def.defaultBody,
      version: typeof override.version === "number" ? override.version : def.version,
      updatedAt: typeof override.updatedAt === "string" ? override.updatedAt : def.updatedAt,
      updatedBy: typeof override.updatedBy === "string" ? override.updatedBy : def.updatedBy,
    };
  });
}

function getDefaultSettings(provider: EmailProviderName = "GoogleWorkspace"): EmailSettingsDiagnostic {
  const isGoogle = provider === "GoogleWorkspace";
  const isHostinger = provider === "Hostinger";
  return {
    provider,
    sendingDomain: "frashioncart.com",
    senderEmail:
      isGoogle || isHostinger
        ? "FrashionCart <frashioncart@frashioncart.com>"
        : "FrashionCart <notifications@frashioncart.com>",
    replyToEmail: isGoogle || isHostinger ? "frashioncart@frashioncart.com" : "support@frashioncart.com",
    isApiKeyConfigured: false,
    connectionStatus: "not_tested",
    webhookStatus: "not_configured",
    googleWorkspaceSmtpHost: "smtp.gmail.com",
    googleWorkspaceSmtpPort: 465,
    googleWorkspaceWebmailUrl: "https://mail.google.com",
    hostingerSmtpHost: "smtp.hostinger.com",
    hostingerSmtpPort: 465,
    hostingerImapHost: "imap.hostinger.com",
    hostingerWebmailUrl: "https://mail.hostinger.com",
  };
}

export function EmailCentreProvider({ children }: { children: ReactNode }) {
  const { user, getAuthHeaders } = useAuth();
  const isAdminSession = user?.role === "admin" || user?.role === "super_admin";
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateDefinition[]>(DEFAULT_EMAIL_TEMPLATES);
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState<EmailSettingsDiagnostic>(() =>
    getDefaultSettings("GoogleWorkspace"),
  );

  const persistSettings = useCallback((next: EmailSettingsDiagnostic) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const runDiagnosticCheck = useCallback(
    async (provider?: EmailProviderName): Promise<EmailSettingsDiagnostic> => {
      if (!isAdminSession) {
        return settings;
      }
      const query = provider ? `?provider=${encodeURIComponent(provider)}` : "";
      const nowIso = new Date().toISOString();

      try {
        const response = await fetch(`/api/admin/email/diagnostic${query}`, {
          method: "GET",
          headers: { Accept: "application/json", ...getAuthHeaders() },
        });
        const data = (await response.json().catch(() => ({}))) as DiagnosticApiResponse;

        if (!data.activeProvider) {
          const fallbackProvider = provider || settings.provider;
          const errMessage =
            data.message || data.error || `Diagnostic endpoint returned HTTP ${response.status}.`;
          const failed: EmailSettingsDiagnostic = {
            ...getDefaultSettings(fallbackProvider),
            ...settings,
            provider: fallbackProvider,
            isApiKeyConfigured: false,
            connectionStatus: "failed",
            lastTestedAt: nowIso,
            lastError: errMessage,
          };
          persistSettings(failed);
          return failed;
        }

        const activeProvider = data.activeProvider;
        const googleInfo = data.providers?.googleWorkspace;
        const hostingerInfo = data.providers?.hostinger;
        const updated: EmailSettingsDiagnostic = {
          provider: activeProvider,
          sendingDomain: data.domain || "frashioncart.com",
          senderEmail:
            data.senderAddress ||
            (activeProvider === "GoogleWorkspace" || activeProvider === "Hostinger"
              ? "FrashionCart <frashioncart@frashioncart.com>"
              : "FrashionCart <notifications@frashioncart.com>"),
          replyToEmail: data.replyToAddress || "frashioncart@frashioncart.com",
          isApiKeyConfigured: Boolean(data.isConfigured),
          connectionStatus: data.ok ? "working" : "failed",
          webhookStatus: data.webhookConfigured ? "configured" : "not_configured",
          googleWorkspaceSmtpHost: googleInfo?.smtpHost || "smtp.gmail.com",
          googleWorkspaceSmtpPort: googleInfo?.smtpPort || 465,
          googleWorkspaceWebmailUrl: googleInfo?.webmailUrl || "https://mail.google.com",
          hostingerSmtpHost: hostingerInfo?.smtpHost || "smtp.hostinger.com",
          hostingerSmtpPort: hostingerInfo?.smtpPort || 465,
          hostingerImapHost: "imap.hostinger.com",
          hostingerWebmailUrl: hostingerInfo?.webmailUrl || "https://mail.hostinger.com",
          lastTestedAt: nowIso,
          lastSuccessfulSend: settings.lastSuccessfulSend,
          lastError: data.ok ? undefined : data.message || "Email provider connection failed.",
        };
        persistSettings(updated);
        return updated;
      } catch (err) {
        const fallbackProvider = provider || settings.provider;
        const errMessage =
          err instanceof Error ? err.message : "Could not reach /api/admin/email/diagnostic.";
        const failed: EmailSettingsDiagnostic = {
          ...getDefaultSettings(fallbackProvider),
          ...settings,
          provider: fallbackProvider,
          connectionStatus: "failed",
          lastTestedAt: nowIso,
          lastError: errMessage,
        };
        persistSettings(failed);
        return failed;
      }
    },
    [getAuthHeaders, isAdminSession, persistSettings, settings],
  );

  const switchProvider = (provider: EmailProviderName) => {
    const updated: EmailSettingsDiagnostic = {
      ...getDefaultSettings(provider),
      lastSuccessfulSend: settings.lastSuccessfulSend,
      webhookStatus: settings.webhookStatus,
    };
    persistSettings(updated);
    void runDiagnosticCheck(provider);
  };

  // Load persisted logs, templates, settings, and verify real server gateway status
  useEffect(() => {
    let savedProvider: EmailProviderName | undefined;
    try {
      const storedEmails = localStorage.getItem(EMAILS_STORAGE_KEY);
      if (storedEmails) {
        const parsed = JSON.parse(storedEmails) as EmailRecord[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (e) => e && !e.id.startsWith("seed-email-") && !e.id.startsWith("email_seed_"),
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
        setTemplates(mergeTemplatesWithDefaults(JSON.parse(storedTemplates)));
      }

      const storedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) {
        const parsedSettings = JSON.parse(storedSettings) as Partial<EmailSettingsDiagnostic>;
        if (
          parsedSettings.provider === "GoogleWorkspace" ||
          parsedSettings.provider === "Hostinger" ||
          parsedSettings.provider === "Resend"
        ) {
          savedProvider = parsedSettings.provider;
        }
        setSettings((prev) => ({ ...prev, ...parsedSettings }));
      }
    } catch (e) {
      console.error("Failed to load email centre records from local storage", e);
      setEmails([]);
    }

    if (!isAdminSession) {
      return;
    }

    // Load authoritative server email logs from PostgreSQL when authenticated as admin
    void fetch("/api/admin/email/logs", {
      method: "GET",
      headers: { Accept: "application/json", ...getAuthHeaders() },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; emails?: EmailRecord[] };
        if (data.ok && Array.isArray(data.emails)) {
          setEmails(data.emails);
        }
      })
      .catch(() => {
        // ignore network hiccups on background hydration
      });

    // Run real diagnostic check only when signed in as an administrator
    void fetch(`/api/admin/email/diagnostic${savedProvider ? `?provider=${savedProvider}` : ""}`, {
      method: "GET",
      headers: { Accept: "application/json", ...getAuthHeaders() },
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as DiagnosticApiResponse;
        if (!data.activeProvider) return;
        const activeProvider = data.activeProvider;
        const hostingerInfo = data.providers?.hostinger;
        setSettings((prev) => {
          const next: EmailSettingsDiagnostic = {
            ...prev,
            provider: activeProvider,
            sendingDomain: data.domain || prev.sendingDomain,
            senderEmail: data.senderAddress || prev.senderEmail,
            replyToEmail: data.replyToAddress || prev.replyToEmail,
            isApiKeyConfigured: Boolean(data.isConfigured),
            connectionStatus: data.ok ? "working" : "failed",
            webhookStatus: data.webhookConfigured ? "configured" : "not_configured",
            hostingerSmtpHost: hostingerInfo?.smtpHost || prev.hostingerSmtpHost,
            hostingerSmtpPort: hostingerInfo?.smtpPort || prev.hostingerSmtpPort,
            hostingerWebmailUrl: hostingerInfo?.webmailUrl || prev.hostingerWebmailUrl,
            lastTestedAt: new Date().toISOString(),
            lastError: data.ok ? undefined : data.message,
          };
          try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      })
      .catch(() => {
        // Ignore silent mount network failures; explicit diagnostic check handles error state
      });
  }, [getAuthHeaders, isAdminSession]);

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

  const dispatchViaServerApi = async (payload: {
    provider: EmailProviderName;
    to: string;
    toName?: string;
    subject: string;
    html: string;
    text?: string;
    replyTo?: string;
    isTest?: boolean;
    templateId?: string;
    idempotencyKey?: string;
  }): Promise<
    | {
        ok: true;
        provider: EmailProviderName;
        providerMessageId: string;
        from: string;
        replyTo: string;
      }
    | { ok: false; provider: EmailProviderName; error: string }
  > => {
    if (!isAdminSession) {
      return {
        ok: false,
        provider: payload.provider,
        error: "Administrator authorization required to dispatch outbound server emails.",
      };
    }

    try {
      const response = await fetch("/api/admin/email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as SendApiResponse;

      if (response.ok && data.ok && data.providerMessageId) {
        return {
          ok: true,
          provider: data.provider || payload.provider,
          providerMessageId: data.providerMessageId,
          from: data.from || settings.senderEmail,
          replyTo: data.replyTo || payload.replyTo || settings.replyToEmail,
        };
      }

      const errMsg =
        data.error || data.message || `Email server rejected dispatch (HTTP ${response.status}).`;
      return { ok: false, provider: data.provider || payload.provider, error: errMsg };
    } catch (err) {
      return {
        ok: false,
        provider: payload.provider,
        error: err instanceof Error ? err.message : "Network error reaching email dispatch API.",
      };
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
    const idempotencyKey = `${emailId}`;
    const nowIso = new Date().toISOString();
    const matchedTemplate = templates.find((t) => t.id === params.templateId);
    const activeProvider = settings.provider;

    const requestedEvent: EmailDeliveryEvent = {
      id: `ev_${Date.now()}_1`,
      type: "email.requested",
      timestamp: nowIso,
      details: `Email requested by ${user?.email || "Admin"} via ${activeProvider}.`,
    };

    const dispatchResult = await dispatchViaServerApi({
      provider: activeProvider,
      to: params.to.trim(),
      toName: params.toName,
      subject: params.subject.trim(),
      html: params.html,
      text: params.text,
      replyTo: params.replyTo || settings.replyToEmail,
      isTest: params.isTest,
      templateId: params.templateId,
      idempotencyKey,
    });

    const completedIso = new Date().toISOString();

    if (dispatchResult.ok) {
      const newRecord: EmailRecord = {
        id: emailId,
        providerMessageId: dispatchResult.providerMessageId,
        to: params.to.trim(),
        toName: params.toName,
        from: dispatchResult.from,
        replyTo: dispatchResult.replyTo,
        subject: params.subject.trim(),
        html: params.html,
        text: params.text,
        templateId: params.templateId,
        templateName: matchedTemplate?.name,
        category: params.category || "custom",
        status: "accepted",
        idempotencyKey,
        createdAt: nowIso,
        isTest: params.isTest,
        metadata: { ...params.metadata, provider: dispatchResult.provider },
        events: [
          requestedEvent,
          {
            id: `ev_${Date.now()}_2`,
            type: "email.sent",
            timestamp: completedIso,
            details: `Accepted by ${dispatchResult.provider} gateway (ID: ${dispatchResult.providerMessageId}).`,
            providerEventId: dispatchResult.providerMessageId,
          },
        ],
      };

      setEmails((prev) => {
        const next = [newRecord, ...prev];
        try {
          localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      persistSettings({
        ...settings,
        provider: dispatchResult.provider,
        senderEmail: dispatchResult.from,
        replyToEmail: dispatchResult.replyTo,
        isApiKeyConfigured: true,
        connectionStatus: "working",
        lastSuccessfulSend: completedIso,
        lastTestedAt: completedIso,
        lastError: undefined,
      });

      setIsLoading(false);
      return { ok: true, id: emailId, providerMessageId: dispatchResult.providerMessageId };
    }

    const failedRecord: EmailRecord = {
      id: emailId,
      to: params.to.trim(),
      toName: params.toName,
      from: settings.senderEmail,
      replyTo: params.replyTo || settings.replyToEmail,
      subject: params.subject.trim(),
      html: params.html,
      text: params.text,
      templateId: params.templateId,
      templateName: matchedTemplate?.name,
      category: params.category || "custom",
      status: "failed",
      failureReason: dispatchResult.error,
      idempotencyKey,
      createdAt: nowIso,
      isTest: params.isTest,
      metadata: { ...params.metadata, provider: dispatchResult.provider },
      events: [
        requestedEvent,
        {
          id: `ev_${Date.now()}_2`,
          type: "email.failed",
          timestamp: completedIso,
          details: dispatchResult.error,
        },
      ],
    };

    setEmails((prev) => {
      const next = [failedRecord, ...prev];
      try {
        localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    persistSettings({
      ...settings,
      lastTestedAt: completedIso,
      lastError: dispatchResult.error,
    });

    setIsLoading(false);
    return { ok: false, error: dispatchResult.error };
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

  const sendTransactionalEmail: EmailCentreContextType["sendTransactionalEmail"] = async (
    params,
  ) => {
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

    setIsLoading(true);
    const nowIso = new Date().toISOString();
    const retryKey = `${record.id}_retry_${(record.retriesCount || 0) + 1}`;

    const dispatchResult = await dispatchViaServerApi({
      provider: settings.provider,
      to: record.to,
      toName: record.toName,
      subject: record.subject,
      html: record.html,
      text: record.text,
      replyTo: record.replyTo,
      isTest: record.isTest,
      templateId: record.templateId,
      idempotencyKey: retryKey,
    });

    const completedIso = new Date().toISOString();
    const requestEvent: EmailDeliveryEvent = {
      id: `ev_retry_${Date.now()}`,
      type: "email.requested",
      timestamp: nowIso,
      details: `Administrator triggered manual retry via ${settings.provider}.`,
    };

    if (dispatchResult.ok) {
      const updatedEvents: EmailDeliveryEvent[] = [
        ...record.events,
        requestEvent,
        {
          id: `ev_retry_sent_${Date.now()}`,
          type: "email.sent",
          timestamp: completedIso,
          details: `Accepted by ${dispatchResult.provider} gateway on retry (ID: ${dispatchResult.providerMessageId}).`,
          providerEventId: dispatchResult.providerMessageId,
        },
      ];

      const next = emails.map((e) =>
        e.id === emailId
          ? {
              ...e,
              providerMessageId: dispatchResult.providerMessageId,
              from: dispatchResult.from,
              status: "accepted" as EmailStatus,
              failureReason: undefined,
              retriesCount: (e.retriesCount || 0) + 1,
              events: updatedEvents,
            }
          : e,
      );

      persistEmails(next);
      setIsLoading(false);
      return { ok: true };
    }

    const failedEvents: EmailDeliveryEvent[] = [
      ...record.events,
      requestEvent,
      {
        id: `ev_retry_fail_${Date.now()}`,
        type: "email.failed",
        timestamp: completedIso,
        details: dispatchResult.error,
      },
    ];

    const next = emails.map((e) =>
      e.id === emailId
        ? {
            ...e,
            status: "failed" as EmailStatus,
            failureReason: dispatchResult.error,
            retriesCount: (e.retriesCount || 0) + 1,
            events: failedEvents,
          }
        : e,
    );

    persistEmails(next);
    setIsLoading(false);
    return { ok: false, error: dispatchResult.error };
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
    const next = templates.map((t) =>
      t.id === id ? { ...defaultTpl, version: t.version + 1 } : t,
    );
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
        failureReason:
          eventType === "email.bounced" || eventType === "email.failed"
            ? details || "Mailbox unavailable"
            : e.failureReason,
        bouncedAt: eventType === "email.bounced" ? nowIso : e.bouncedAt,
        deliveredAt: eventType === "email.delivered" ? nowIso : e.deliveredAt,
        events: [
          ...e.events,
          {
            id: `ev_webhook_${Date.now()}`,
            type: eventType,
            timestamp: nowIso,
            details: details || `Simulated webhook received: ${eventType}`,
            providerEventId: `evt_${Math.random().toString(36).slice(2, 9)}`,
          },
        ],
      };
    });

    persistEmails(next);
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
