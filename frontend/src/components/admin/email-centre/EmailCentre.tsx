import { useState } from "react";
import { EmailOverview } from "./EmailOverview";
import { EmailCompose } from "./EmailCompose";
import { EmailTemplates } from "./EmailTemplates";
import { EmailActivity } from "./EmailActivity";
import { EmailTransactional } from "./EmailTransactional";
import { EmailSettings } from "./EmailSettings";
import { useEmailCentre } from "@/lib/email-store";
import {
  LayoutGrid,
  Send,
  FileText,
  Clock,
  Zap,
  ShieldCheck,
  Mail,
} from "lucide-react";

export type EmailCentreTab =
  | "overview"
  | "compose"
  | "templates"
  | "activity"
  | "transactional"
  | "settings";

export function EmailCentre() {
  const [activeTab, setActiveTab] = useState<EmailCentreTab>("overview");
  const [selectedComposeTemplate, setSelectedComposeTemplate] = useState<string | undefined>(undefined);
  const [inspectedEmailId, setInspectedEmailId] = useState<string | null>(null);

  const { emails, templates } = useEmailCentre();

  const handleInspectEmail = (emailId: string) => {
    setInspectedEmailId(emailId);
    setActiveTab("activity");
  };

  const handleSelectTemplateForCompose = (templateId: string) => {
    setSelectedComposeTemplate(templateId);
    setActiveTab("compose");
  };

  const handleEmailSent = (emailId: string) => {
    setInspectedEmailId(emailId);
  };

  const failedCount = emails.filter((e) => e.status === "failed").length;

  return (
    <div className="space-y-6">
      {/* Email Centre Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#161616] p-1.5 text-xs font-medium">
        {[
          { key: "overview", label: "Overview", icon: LayoutGrid },
          { key: "compose", label: "Compose Email", icon: Send },
          { key: "templates", label: `Email Templates (${templates.length})`, icon: FileText },
          {
            key: "activity",
            label: "Email Activity",
            icon: Clock,
            badge: failedCount > 0 ? `${failedCount} Failed` : undefined,
          },
          { key: "transactional", label: "Transactional Triggers", icon: Zap },
          { key: "settings", label: "Email Settings", icon: ShieldCheck },
        ].map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            onClick={() => {
              setActiveTab(key as EmailCentreTab);
              if (key !== "compose") setSelectedComposeTemplate(undefined);
            }}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 transition-all cursor-pointer ${
              activeTab === key
                ? "bg-amber-500 text-black font-bold shadow-md shadow-amber-500/10"
                : "text-white/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
            {badge && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                  activeTab === key ? "bg-black text-rose-400" : "bg-rose-500/20 text-rose-400"
                }`}
              >
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Render Active Sub-section */}
      {activeTab === "overview" && (
        <EmailOverview onNavigate={setActiveTab} onInspectEmail={handleInspectEmail} />
      )}

      {activeTab === "compose" && (
        <EmailCompose
          initialTemplateId={selectedComposeTemplate}
          onEmailSent={handleEmailSent}
        />
      )}

      {activeTab === "templates" && (
        <EmailTemplates onSelectForCompose={handleSelectTemplateForCompose} />
      )}

      {activeTab === "activity" && (
        <EmailActivity
          selectedEmailId={inspectedEmailId}
          onClearSelection={() => setInspectedEmailId(null)}
        />
      )}

      {activeTab === "transactional" && (
        <EmailTransactional
          onViewActivity={(id) => {
            if (id) setInspectedEmailId(id);
            setActiveTab("activity");
          }}
        />
      )}

      {activeTab === "settings" && <EmailSettings />}
    </div>
  );
}
