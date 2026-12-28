import { useState, useMemo } from "react";
import { useEmailCentre } from "@/lib/email-store";
import type { EmailCategory, EmailTemplateDefinition } from "@shared/types/email";
import { DEFAULT_EMAIL_TEMPLATES, renderEmailTemplate, type TemplateVariables } from "@backend/email/templates";
import {
  FileText,
  Search,
  SlidersHorizontal,
  Edit2,
  Sparkles,
  Eye,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Send,
  X,
  Plus,
  ShieldCheck,
  Package,
  Building2,
  User,
} from "lucide-react";

export function EmailTemplates({
  onSelectForCompose,
}: {
  onSelectForCompose: (templateId: string) => void;
}) {
  const { templates, settings, updateTemplate, resetTemplate, sendTestEmail } = useEmailCentre();

  const [activeCategory, setActiveCategory] = useState<EmailCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplateDefinition | null>(null);

  // Form states inside editor
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [testRecipient, setTestRecipient] = useState(settings.replyToEmail || "support@frashioncart.com");
  const [sendingTest, setSendingTest] = useState(false);
  const [editorFeedback, setEditorFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (activeCategory !== "all" && tpl.category !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = tpl.name.toLowerCase().includes(q);
        const matchSubject = tpl.subject.toLowerCase().includes(q);
        const matchDesc = tpl.description.toLowerCase().includes(q);
        const matchVar = tpl.variables.some((v) => v.toLowerCase().includes(q));
        if (!matchName && !matchSubject && !matchDesc && !matchVar) return false;
      }
      return true;
    });
  }, [templates, activeCategory, searchQuery]);

  const openEditor = (tpl: EmailTemplateDefinition) => {
    setEditingTemplate(tpl);
    setEditSubject(tpl.subject);
    setEditBody(tpl.defaultBody);
    setEditorFeedback(null);
  };

  const handleSave = () => {
    if (!editingTemplate) return;
    updateTemplate(editingTemplate.id, {
      subject: editSubject,
      defaultBody: editBody,
    });
    setEditingTemplate((prev) =>
      prev
        ? {
            ...prev,
            subject: editSubject,
            defaultBody: editBody,
            version: prev.version + 1,
            updatedAt: new Date().toISOString(),
          }
        : null,
    );
    setEditorFeedback({ type: "success", message: "Template version updated and published." });
    setTimeout(() => setEditorFeedback(null), 3000);
  };

  const handleReset = () => {
    if (!editingTemplate) return;
    resetTemplate(editingTemplate.id);
    const original = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === editingTemplate.id);
    if (original) {
      setEditSubject(original.subject);
      setEditBody(original.defaultBody);
      setEditingTemplate({ ...original, version: editingTemplate.version + 1 });
    }
    setEditorFeedback({ type: "success", message: "Reset to factory system template." });
    setTimeout(() => setEditorFeedback(null), 3000);
  };

  // Preview computation in editor
  const previewHtml = useMemo(() => {
    if (!editingTemplate) return "";
    const mockVars: TemplateVariables = {
      customerName: "Thandeka Mthembu",
      applicantName: "Leanne Viviers",
      sellerName: "Rich Mnisi Studio",
      brandName: "Rich Mnisi Atelier",
      brandId: "brand_rich_mnisi",
      brandSlug: "rich-mnisi",
      orderNumber: "FC-20261011-8891",
      orderDate: new Date().toLocaleDateString("en-ZA"),
      totalAmount: "R5,200.00",
      amount: "R5,200.00",
      paymentMethod: "PayFast (Instant EFT)",
      paymentReference: "PF_882910",
      shippingAddress: "14 Kloof Street, Gardens, Cape Town, 8001",
      itemCount: "2",
      carrier: "The Courier Guy",
      trackingNumber: "TCG-ZA-991283",
      productName: "Heritage Wool Overcoat",
      returnReason: "Size adjustment",
      refundAmount: "R5,200.00",
      refundReference: "REF-20261011-99",
      applicationNumber: "APP-FC-9821",
      brandLocation: "Johannesburg, Gauteng",
      applicantEmail: "designer@richmnisi.com",
      verificationCode: "774921",
      timestamp: new Date().toLocaleString("en-ZA"),
      email: "user@frashioncart.com",
      actionUrl: "https://frashioncart.com",
      actionDetails: "Please upload certified RSA Director Identification.",
      sellerEarnings: "R4,680.00",
      itemDetails: "1x Heritage Wool Overcoat (Size 36 / Sand)",
      ticketId: "TCK-9901",
      ticketSubject: "Courier dispatch question",
      userName: "Thandeka Mthembu",
      userEmail: "customer@gmail.com",
      alertEvent: "Admin password update",
      alertDetails: "Cape Town, South Africa (Windows / Edge)",
      failureReason: "Card limit exceeded",
      cancellationReason: "Requested by customer",
      refundStatus: "Pending refund clearance",
      errorMessage: "Bank declined charge",
    };

    const rendered = renderEmailTemplate(
      {
        ...editingTemplate,
        subject: editSubject,
        defaultBody: editBody,
      },
      mockVars,
    );

    return rendered.html;
  }, [editingTemplate, editSubject, editBody]);

  const insertVariable = (variable: string) => {
    setEditBody((prev) => `${prev} {{${variable}}}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
            <FileText className="h-3.5 w-3.5" />
            Template Management & Version Control
          </div>
          <h2 className="text-xl font-bold text-white mt-1">Branded Email Templates</h2>
          <p className="text-xs text-white/60">
            {templates.length} system-approved luxury transactional and administrative templates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates or variables..."
              className="w-64 rounded-lg border border-white/10 bg-[#161616] pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/5 pb-2 text-xs">
        {(
          [
            { id: "all", label: `All Templates (${templates.length})` },
            { id: "customer", label: "Customer & Auth" },
            { id: "order", label: "Orders & Fulfillment" },
            { id: "seller", label: "Sellers & Designers" },
            { id: "admin", label: "Administration" },
            { id: "security", label: "Security" },
          ] as const
        ).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setActiveCategory(id)}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              activeCategory === id
                ? "bg-amber-500 text-black font-semibold shadow-xs"
                : "text-white/60 hover:text-white hover:bg-white/5"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Templates Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-xl border border-white/10 bg-[#161616] p-5 flex flex-col justify-between hover:border-amber-500/40 transition-all group"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-400 uppercase tracking-wider">
                  {tpl.category}
                </span>
                <span className="text-[10px] font-mono text-white/40">v{tpl.version}.0</span>
              </div>

              <h3 className="text-sm font-semibold text-white mt-3 group-hover:text-amber-400 transition-colors">
                {tpl.name}
              </h3>
              <p className="text-xs text-white/50 mt-1 line-clamp-2">{tpl.description}</p>

              <div className="mt-3 rounded bg-[#111] p-2 text-[11px] text-white/80 font-medium truncate">
                <span className="text-white/40">Subject: </span>
                {tpl.subject}
              </div>

              {/* Variable Pills */}
              <div className="mt-3 flex flex-wrap gap-1">
                {tpl.variables.slice(0, 4).map((v) => (
                  <span
                    key={v}
                    className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-mono text-white/60"
                  >
                    {`{{${v}}}`}
                  </span>
                ))}
                {tpl.variables.length > 4 && (
                  <span className="text-[9px] text-white/40 self-center">
                    +{tpl.variables.length - 4} more
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-[10px] text-white/40">
                Updated {new Date(tpl.updatedAt).toLocaleDateString("en-ZA")}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSelectForCompose(tpl.id)}
                  title="Use in Compose"
                  className="rounded border border-white/10 p-1.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => openEditor(tpl)}
                  className="flex items-center gap-1 rounded bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  <Edit2 className="h-3 w-3" />
                  Edit & Preview
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Slide-over / Modal Template Editor */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl rounded-2xl border border-white/15 bg-[#141414] shadow-2xl overflow-hidden my-6">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#181818] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-amber-500/10 border border-amber-500/20 grid place-items-center text-amber-400">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{editingTemplate.name}</h3>
                  <p className="text-xs text-white/50">
                    Template ID: <span className="font-mono text-amber-400">{editingTemplate.id}</span> · Version {editingTemplate.version}.0
                  </p>
                </div>
              </div>

              <button
                onClick={() => setEditingTemplate(null)}
                className="rounded-lg p-2 text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Feedback Alert */}
            {editorFeedback && (
              <div
                className={`border-b px-6 py-2 text-xs font-semibold flex items-center gap-2 ${
                  editorFeedback.type === "success"
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/20 text-rose-300"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {editorFeedback.message}
              </div>
            )}

            {/* Modal Content: 2-column editor & preview */}
            <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10 max-h-[75vh] overflow-y-auto">
              {/* Left Column: Editor controls (6 cols) */}
              <div className="lg:col-span-6 p-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    Subject Line Template
                  </label>
                  <input
                    type="text"
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-white font-medium focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-white/70">Insert Variable Tokens</label>
                    <span className="text-[10px] text-white/40">Click to append to body</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1 bg-[#101010] rounded-lg border border-white/5">
                    {editingTemplate.variables.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => insertVariable(v)}
                        className="rounded border border-amber-500/20 bg-amber-500/5 px-2 py-0.5 text-[10px] font-mono text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                      >
                        + {`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    HTML Message Body Template
                  </label>
                  <textarea
                    rows={11}
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#101010] p-3 text-xs text-white font-mono leading-relaxed focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Test Dispatch Box */}
                <div className="rounded-lg border border-white/10 bg-[#101010] p-3 space-y-2">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Send className="h-3 w-3 text-amber-400" /> Send Live Test of this Template
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={testRecipient}
                      onChange={(e) => setTestRecipient(e.target.value)}
                      placeholder="test.inbox@domain.co.za"
                      className="flex-1 rounded border border-white/10 bg-[#161616] px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingTest || !testRecipient.trim()}
                      onClick={async () => {
                        setSendingTest(true);
                        setEditorFeedback(null);
                        const res = await sendTestEmail({
                          to: testRecipient.trim(),
                          templateId: editingTemplate.id,
                        });
                        setSendingTest(false);
                        if (res.ok) {
                          setEditorFeedback({
                            type: "success",
                            message: `Test email accepted by ${settings.provider} for ${testRecipient}.`,
                          });
                        } else {
                          setEditorFeedback({
                            type: "error",
                            message: res.error || "Failed to send test email.",
                          });
                        }
                      }}
                      className="rounded bg-amber-500/20 border border-amber-500/40 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/30 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {sendingTest ? "Sending..." : "Send Test"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Luxury Preview (6 cols) */}
              <div className="lg:col-span-6 p-6 bg-[#0c0c0c] flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-amber-400" />
                      Live Template Rendering
                    </div>
                    <span className="text-[10px] text-white/40">Sample data injected</span>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#141414] overflow-hidden">
                    <iframe
                      title="Template Live Preview"
                      srcDoc={previewHtml}
                      className="w-full h-[430px] border-0 bg-transparent"
                      sandbox="allow-same-origin"
                    />
                  </div>
                </div>

                {/* Editor Action Buttons */}
                <div className="flex items-center justify-between border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset to Default
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingTemplate(null)}
                      className="rounded-lg border border-white/10 px-4 py-1.5 text-xs font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="rounded-lg bg-amber-500 px-5 py-1.5 text-xs font-bold text-black hover:bg-amber-400 transition-colors shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      Publish Revision
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
