import { useState, useMemo, useEffect } from "react";
import { useEmailCentre } from "@/lib/email-store";
import { useAuth } from "@/lib/auth-store";
import { renderBrandedEmailHtml, escapeHtml } from "@backend/email/layout";
import {
  Send,
  Sparkles,
  Eye,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  User,
  Building2,
  FileText,
  Mail,
  ShieldCheck,
  Check,
} from "lucide-react";

export function EmailCompose({
  initialTemplateId,
  onEmailSent,
}: {
  initialTemplateId?: string;
  onEmailSent?: (emailId: string) => void;
}) {
  const { templates, settings, sendAdminEmail, isLoading } = useEmailCentre();
  const { user } = useAuth();

  const [recipient, setRecipient] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId || "none");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [category, setCategory] = useState<"customer" | "order" | "seller" | "admin" | "security" | "custom">("custom");
  const [previewTab, setPreviewTab] = useState<"visual" | "html">("visual");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
    emailId?: string;
    providerId?: string;
  } | null>(null);

  useEffect(() => {
    if (initialTemplateId) {
      setSelectedTemplateId(initialTemplateId);
    }
  }, [initialTemplateId]);

  // When template selection changes, populate subject & body
  useEffect(() => {
    if (selectedTemplateId && selectedTemplateId !== "none") {
      const tpl = templates.find((t) => t.id === selectedTemplateId);
      if (tpl) {
        setSubject(tpl.subject);
        setBodyText(tpl.defaultBody);
        setCategory(tpl.category);
      }
    }
  }, [selectedTemplateId, templates]);

  // Quick recipient selector presets
  const recipientPresets = [
    { label: "Admin Concierge", email: settings.replyToEmail, name: "FrashionCart Concierge" },
    ...(user?.email
      ? [{ label: `My Inbox (${user.email})`, email: user.email, name: user.fullName || "Administrator" }]
      : []),
  ];

  const interpolateEmailContent = (raw: string, isTestPreview: boolean) => {
    const safeName = recipientName.trim() || (isTestPreview ? "Valued Client" : "Customer");
    const replacements: Record<string, string> = {
      customerName: safeName,
      applicantName: safeName,
      sellerName: safeName,
      userName: safeName,
      email: recipient.trim() || settings.replyToEmail,
      userEmail: recipient.trim() || settings.replyToEmail,
      applicantEmail: recipient.trim() || settings.replyToEmail,
      actionUrl: "https://frashioncart.com",
      timestamp: new Date().toLocaleString("en-ZA"),
      ...(isTestPreview
        ? {
            brandName: "Rich Mnisi Atelier",
            orderNumber: "FC-20261011-99A1",
            orderDate: new Date().toLocaleDateString("en-ZA"),
            totalAmount: "R4,850.00",
            amount: "R4,850.00",
            paymentMethod: "PayFast Instant EFT",
            shippingAddress: "14 Kloof Street, Gardens, Cape Town, 8001",
            carrier: "The Courier Guy",
            trackingNumber: "TCG-ZA-889123",
          }
        : {}),
    };

    let cleanContent = raw;
    for (const [k, v] of Object.entries(replacements)) {
      const reg = new RegExp(`{{\\s*${k}\\s*}}`, "g");
      cleanContent = cleanContent.replace(reg, v);
    }
    return cleanContent;
  };

  // Rendered preview HTML
  const renderedPreview = useMemo(() => {
    const cleanContent = interpolateEmailContent(bodyText, true);
    const cleanSubject = interpolateEmailContent(subject, true);

    return renderBrandedEmailHtml({
      title: cleanSubject || "FrashionCart S.A. Notification",
      contentHtml: cleanContent || "<p>Write your message content in the editor to preview...</p>",
      ctaText: cleanContent.includes("https://") ? "View in Portal" : undefined,
      ctaUrl: "https://frashioncart.com",
    });
  }, [bodyText, subject, recipientName, recipient, settings.replyToEmail]);

  const handleSend = async (isTest: boolean) => {
    setFeedback(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipient.trim())) {
      setFeedback({ type: "error", message: "Please provide a valid recipient email address." });
      return;
    }

    if (!subject.trim()) {
      setFeedback({ type: "error", message: "Subject line is required." });
      return;
    }

    if (!bodyText.trim()) {
      setFeedback({ type: "error", message: "Email message body cannot be empty." });
      return;
    }

    const preparedSubject = interpolateEmailContent(subject.trim(), isTest);
    const preparedBody = interpolateEmailContent(bodyText, isTest);
    const finalSubject = isTest ? `[TEST] ${preparedSubject}` : preparedSubject;
    const finalHtml = renderBrandedEmailHtml({
      title: preparedSubject,
      contentHtml: preparedBody,
      ctaText: preparedBody.includes("https://") ? "View in Portal" : undefined,
      ctaUrl: "https://frashioncart.com",
    });

    const res = await sendAdminEmail({
      to: recipient.trim(),
      toName: recipientName.trim() || undefined,
      subject: finalSubject,
      html: finalHtml,
      templateId: selectedTemplateId !== "none" ? selectedTemplateId : undefined,
      category,
      isTest,
    });

    if (res.ok) {
      setFeedback({
        type: "success",
        message: isTest
          ? `Test email accepted by ${settings.provider} for ${recipient}.`
          : `Email accepted by ${settings.provider} for ${recipient}. Recorded in Activity Log.`,
        emailId: res.id,
        providerId: res.providerMessageId,
      });
      if (onEmailSent) onEmailSent(res.id);
    } else {
      setFeedback({
        type: "error",
        message: res.error || "Failed to dispatch email. Check gateway configuration in Email Settings.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="border-b border-white/10 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
          <Send className="h-3.5 w-3.5" />
          Direct Dispatch & Testing Console
        </div>
        <h2 className="text-xl font-bold text-white mt-1">Compose Email</h2>
        <p className="text-xs text-white/60">
          Send branded transactional updates, seller notices, or verified test messages via {settings.provider}.
        </p>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`flex items-start justify-between rounded-lg border p-4 text-xs ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">{feedback.message}</div>
              {feedback.providerId && (
                <div className="mt-1 text-[11px] font-mono text-white/60">
                  {settings.provider} Message ID: {feedback.providerId}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-white/60 hover:text-white transition-colors cursor-pointer text-sm"
          >
            &times;
          </button>
        </div>
      )}

      {/* Two Column Grid: Form Editor on Left, Live Preview on Right */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Form: 6 columns */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-4">
            {/* Template Selector */}
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">
                Load Approved Template (Optional)
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none cursor-pointer"
              >
                <option value="none">— Custom Message (Blank) —</option>
                <optgroup label="Customer Workflows">
                  {templates
                    .filter((t) => t.category === "customer" || t.category === "security")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Order & Fulfillment Workflows">
                  {templates
                    .filter((t) => t.category === "order")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Seller & Designer Workflows">
                  {templates
                    .filter((t) => t.category === "seller")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Administrative Alerts">
                  {templates
                    .filter((t) => t.category === "admin")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>

            {/* Recipient Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-white/70">Recipient Quick-Select</label>
                <span className="text-[10px] text-white/40">Verified stakeholders</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recipientPresets.map((preset) => (
                  <button
                    key={preset.email}
                    type="button"
                    onClick={() => {
                      setRecipient(preset.email);
                      setRecipientName(preset.name);
                    }}
                    className={`rounded border px-2 py-1 text-[10px] transition-colors cursor-pointer ${
                      recipient === preset.email
                        ? "border-amber-400 bg-amber-400/10 text-amber-300 font-semibold"
                        : "border-white/10 bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Recipient Input */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">
                  Recipient Email <span className="text-amber-400">*</span>
                </label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="e.g. thandeka@example.co.za"
                  className="w-full rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/70 mb-1.5">Recipient Full Name</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Thandeka Mthembu"
                  className="w-full rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Subject Line */}
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">
                Subject Line <span className="text-amber-400">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject of the notification..."
                className="w-full rounded-lg border border-white/10 bg-[#111] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Message Body */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-white/70">
                  Email Message Body (HTML Supported) <span className="text-amber-400">*</span>
                </label>
                <span className="text-[10px] text-white/40">Tokens: {"{{customerName}}"}, {"{{orderNumber}}"}</span>
              </div>
              <textarea
                rows={8}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Enter HTML or plain paragraph message..."
                className="w-full rounded-lg border border-white/10 bg-[#111] p-3 text-xs text-white font-mono placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Category Selector & From Details */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/60">
              <div className="truncate max-w-full">
                <span className="text-white/40">Sender: </span>
                <span className="text-white font-mono text-[11px]">{settings.senderEmail}</span>
              </div>
              <div className="truncate max-w-full">
                <span className="text-white/40">Reply-to: </span>
                <span className="text-white font-mono text-[11px]">{settings.replyToEmail}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isLoading || !recipient}
                onClick={() => handleSend(true)}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Send Branded Test Email
              </button>

              <button
                type="button"
                disabled={isLoading || !recipient || !subject || !bodyText}
                onClick={() => handleSend(false)}
                className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40 transition-colors shadow-md shadow-amber-500/15 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Transmitting...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Dispatch Official Email
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Preview: 6 columns */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              Live Inbox Preview
            </div>

            <div className="flex rounded border border-white/10 bg-[#111] p-0.5 text-[11px]">
              <button
                onClick={() => setPreviewTab("visual")}
                className={`px-2.5 py-0.5 rounded cursor-pointer ${
                  previewTab === "visual" ? "bg-amber-500 text-black font-semibold" : "text-white/60 hover:text-white"
                }`}
              >
                Visual Preview
              </button>
              <button
                onClick={() => setPreviewTab("html")}
                className={`px-2.5 py-0.5 rounded cursor-pointer ${
                  previewTab === "html" ? "bg-amber-500 text-black font-semibold" : "text-white/60 hover:text-white"
                }`}
              >
                HTML Source
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0c0c0c] overflow-hidden shadow-2xl min-h-[480px]">
            {/* Mock Email Client Header */}
            <div className="border-b border-white/10 bg-[#161616] p-3 text-xs text-white/70 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-white/40 w-14">From:</span>
                <span className="text-white font-medium">{settings.senderEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white/40 w-14">To:</span>
                <span className="text-white font-medium">
                  {recipientName ? `${recipientName} <${recipient || "recipient@domain.co.za"}>` : recipient || "recipient@domain.co.za"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white/40 w-14">Subject:</span>
                <span className="text-amber-400 font-semibold">{subject || "No Subject Provided"}</span>
              </div>
            </div>

            {/* Email Render Frame */}
            {previewTab === "visual" ? (
              <div className="p-3 bg-[#0c0c0c] max-h-[560px] overflow-y-auto">
                <iframe
                  title="Branded Email Preview"
                  srcDoc={renderedPreview}
                  className="w-full h-[520px] rounded border-0 bg-transparent"
                  sandbox="allow-same-origin"
                />
              </div>
            ) : (
              <div className="p-4 bg-[#0a0a0a] max-h-[560px] overflow-y-auto font-mono text-[11px] text-emerald-400 whitespace-pre-wrap leading-relaxed">
                {renderedPreview}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
