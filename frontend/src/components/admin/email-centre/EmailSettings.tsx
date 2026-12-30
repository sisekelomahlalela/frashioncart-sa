import { useState } from "react";
import { useEmailCentre } from "@/lib/email-store";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Send,
  Server,
  Globe,
  Mail,
  Lock,
  ExternalLink,
} from "lucide-react";

export function EmailSettings() {
  const { settings, runDiagnosticCheck, sendTestEmail, switchProvider } = useEmailCentre();
  const [testingConnection, setTestingConnection] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [diagRecipient, setDiagRecipient] = useState(
    settings.replyToEmail || "support@frashioncart.com",
  );
  const [diagSending, setDiagSending] = useState(false);
  const [diagFeedback, setDiagFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const webhookUrl = "https://frashioncart.com/api/webhooks/resend";

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestFeedback(null);
    try {
      const diag = await runDiagnosticCheck(settings.provider);
      if (diag.connectionStatus === "working") {
        setTestFeedback({
          type: "success",
          message:
            diag.provider === "GoogleWorkspace"
              ? `Google Workspace SMTP (${diag.googleWorkspaceSmtpHost || "smtp.gmail.com"}:${diag.googleWorkspaceSmtpPort || 465}) verified for ${diag.senderEmail}.`
              : diag.provider === "Hostinger"
                ? `Hostinger Business Mail SMTP (${diag.hostingerSmtpHost || "smtp.hostinger.com"}:${diag.hostingerSmtpPort || 465}) verified and connected. Domain ${diag.sendingDomain} ready.`
                : `Resend API connection verified. Active sending domain: ${diag.sendingDomain}.`,
        });
      } else {
        setTestFeedback({
          type: "error",
          message: diag.lastError || `${diag.provider} gateway is not configured or unreachable.`,
        });
      }
    } catch {
      setTestFeedback({ type: "error", message: "Failed to reach email diagnostic endpoint." });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleCopyWebhook = () => {
    void navigator.clipboard?.writeText(webhookUrl);
    setCopiedWebhookUrl(true);
    setTimeout(() => setCopiedWebhookUrl(false), 2500);
  };

  const handleSendDiagnostic = async () => {
    setDiagSending(true);
    setDiagFeedback(null);
    const res = await sendTestEmail({
      to: diagRecipient.trim(),
      templateId: "customer_welcome",
    });
    setDiagSending(false);
    if (res.ok) {
      setDiagFeedback({
        type: "success",
        message: `Diagnostic email accepted by ${settings.provider} for ${diagRecipient} (ID: ${res.providerMessageId}).`,
      });
    } else {
      setDiagFeedback({
        type: "error",
        message: res.error || `Failed to dispatch diagnostic email via ${settings.provider}.`,
      });
    }
  };

  const isConnected = settings.connectionStatus === "working";
  const isGoogle = settings.provider === "GoogleWorkspace";
  const isHostinger = settings.provider === "Hostinger";

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Infrastructure &amp; Mail Gateway
          </div>
          <h2 className="text-xl font-bold text-white mt-1">Email Centre &amp; Gateway Settings</h2>
          <p className="text-xs text-white/60">
            Live server-verified status for Google Workspace (frashioncart@frashioncart.com), Resend REST API, and Hostinger SMTP delivery.
          </p>
        </div>

        {/* Provider Switcher */}
        <div className="flex flex-wrap items-center rounded-lg border border-white/10 bg-[#161616] p-1 text-xs">
          <button
            onClick={() => {
              setTestFeedback(null);
              switchProvider("GoogleWorkspace");
            }}
            className={`rounded px-3 py-1.5 font-semibold transition cursor-pointer ${
              isGoogle ? "bg-amber-500 text-black shadow" : "text-white/60 hover:text-white"
            }`}
          >
            Google Workspace
          </button>
          <button
            onClick={() => {
              setTestFeedback(null);
              switchProvider("Resend");
            }}
            className={`rounded px-3 py-1.5 font-semibold transition cursor-pointer ${
              !isGoogle && !isHostinger ? "bg-amber-500 text-black shadow" : "text-white/60 hover:text-white"
            }`}
          >
            Resend API
          </button>
          <button
            onClick={() => {
              setTestFeedback(null);
              switchProvider("Hostinger");
            }}
            className={`rounded px-3 py-1.5 font-semibold transition cursor-pointer ${
              isHostinger ? "bg-amber-500 text-black shadow" : "text-white/60 hover:text-white"
            }`}
          >
            Hostinger Mail (SMTP)
          </button>
        </div>
      </div>

      {/* Grid: Settings Summary & Health Status */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Left Card: Active Gateway Configuration */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Server className="h-4 w-4 text-amber-400" />
              {isGoogle
                ? "Google Workspace SMTP Gateway"
                : isHostinger
                  ? "Hostinger Mail Gateway"
                  : "Resend API Gateway"}
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                isConnected
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                  : settings.connectionStatus === "failed"
                    ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
                    : "bg-white/5 border-white/10 text-white/60"
              }`}
            >
              {isConnected
                ? "Connected & Active"
                : settings.connectionStatus === "failed"
                  ? "Not Connected"
                  : "Not Tested"}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-white/50">Mail Server Type</span>
              <span className="text-white font-semibold">
                {isGoogle
                  ? "Google Workspace SMTP (TLS)"
                  : isHostinger
                    ? "Hostinger Business SMTP (TLS)"
                    : "Resend RESTful API"}
              </span>
            </div>

            {isGoogle && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-white/50">Google Outgoing (SMTP)</span>
                  <span className="text-amber-400 font-mono font-medium">
                    {settings.googleWorkspaceSmtpHost || "smtp.gmail.com"}:
                    {settings.googleWorkspaceSmtpPort || 465}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white/50">Primary MX Record</span>
                  <span className="text-white font-mono font-medium">SMTP.GOOGLE.com</span>
                </div>
              </>
            )}

            {isHostinger && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-white/50">Hostinger Outgoing (SMTP)</span>
                  <span className="text-amber-400 font-mono font-medium">
                    {settings.hostingerSmtpHost || "smtp.hostinger.com"}:
                    {settings.hostingerSmtpPort || 465}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-white/50">Hostinger Incoming (IMAP)</span>
                  <span className="text-white font-mono font-medium">
                    {settings.hostingerImapHost || "imap.hostinger.com"}:993 (SSL)
                  </span>
                </div>
              </>
            )}

            <div className="flex items-center justify-between">
              <span className="text-white/50">Sending Domain</span>
              <span className="text-white font-mono font-medium">{settings.sendingDomain}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-white/50 shrink-0">Sender Identity (From)</span>
              <span className="text-white font-mono font-medium truncate">
                {settings.senderEmail}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-white/50 shrink-0">Reply-To Address</span>
              <span className="text-white font-mono font-medium truncate">
                {settings.replyToEmail}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-white/5 pt-2">
              <span className="text-white/50 flex items-center gap-1">
                <Lock className="h-3 w-3 text-amber-400" /> Server Credentials
              </span>
              <span
                className={`rounded bg-white/5 px-2 py-0.5 text-[11px] font-mono ${
                  settings.isApiKeyConfigured ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {settings.isApiKeyConfigured ? "Configured on Server" : "Missing Server Secret"}
              </span>
            </div>
          </div>

          {settings.lastError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{settings.lastError}</span>
            </div>
          )}

          <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between gap-2">
            {isGoogle ? (
              <a
                href={settings.googleWorkspaceWebmailUrl || "https://mail.google.com"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-4"
              >
                Open Google Workspace Mail <ExternalLink className="h-3 w-3" />
              </a>
            ) : isHostinger ? (
              <a
                href={settings.hostingerWebmailUrl || "https://mail.hostinger.com"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-4"
              >
                Open Hostinger Webmail <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <a
                href="https://resend.com/emails"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-4"
              >
                Open Resend Dashboard <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <button
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {testingConnection ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Testing {settings.provider}...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Test {settings.provider} Connection
                </>
              )}
            </button>
          </div>

          {testFeedback && (
            <div
              className={`rounded-lg border p-3 text-xs flex items-start gap-2 ${
                testFeedback.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              {testFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              )}
              <span>{testFeedback.message}</span>
            </div>
          )}
        </div>

        {/* Right Card: Domain DNS & Webhook Configuration */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Globe className="h-4 w-4 text-purple-400" />
              Webhooks &amp; Domain Authentication
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                settings.webhookStatus === "configured" || settings.webhookStatus === "verified"
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                  : "bg-amber-500/10 border-amber-500/20 text-amber-300"
              }`}
            >
              {settings.webhookStatus === "configured" || settings.webhookStatus === "verified"
                ? "Webhook Secret Set"
                : "Webhook Secret Missing"}
            </span>
          </div>

          <div className="rounded border border-white/10 bg-[#111] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-amber-400">Resend / Svix Webhook Endpoint</span>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 text-[10px] text-white/70 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                {copiedWebhookUrl ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy URL
                  </>
                )}
              </button>
            </div>
            <div className="font-mono text-[10px] text-white/80 bg-black/40 p-1.5 rounded break-all">
              {webhookUrl}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="rounded border border-white/10 bg-[#111] p-2.5 space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-amber-400">
                <span>SPF Record (TXT)</span>
                <span className="text-white/50">{settings.sendingDomain}</span>
              </div>
              <div className="font-mono text-[10px] text-white/80 bg-black/40 p-1.5 rounded">
                {isGoogle
                  ? "v=spf1 include:_spf.mail.hostinger.com include:_spf.google.com ~all"
                  : isHostinger
                    ? "v=spf1 include:_spf.mail.hostinger.com include:_spf.google.com ~all"
                    : "v=spf1 include:amazonses.com ~all"}
              </div>
            </div>

            <div className="rounded border border-white/10 bg-[#111] p-2.5 space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-amber-400">
                <span>DKIM Authentication</span>
                <span className="text-white/50">2048-bit RSA</span>
              </div>
              <div className="font-mono text-[10px] text-white/80 bg-black/40 p-1.5 rounded">
                {isGoogle
                  ? `google._domainkey.${settings.sendingDomain}`
                  : isHostinger
                    ? `hostingermail1._domainkey.${settings.sendingDomain}`
                    : `resend._domainkey.${settings.sendingDomain}`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live End-to-End Diagnostic Email Transmission */}
      <div className="rounded-xl border border-amber-500/20 bg-[#161616] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Mail className="h-4 w-4 text-amber-400" />
            Send Live End-to-End Diagnostic Email via {settings.provider}
          </h3>
          <p className="text-xs text-white/60 mt-0.5">
            Test real delivery by dispatching a branded message from{" "}
            <span className="text-amber-400 font-mono">{settings.senderEmail}</span> to your inbox.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={diagRecipient}
            onChange={(e) => setDiagRecipient(e.target.value)}
            placeholder="Enter destination email address..."
            className="flex-1 rounded-lg border border-white/10 bg-[#111] px-3.5 py-2 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
          />
          <button
            onClick={handleSendDiagnostic}
            disabled={diagSending || !diagRecipient.trim()}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40 transition-colors shadow-md shadow-amber-500/15 cursor-pointer shrink-0"
          >
            {diagSending ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Transmitting via {settings.provider}...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Dispatch Diagnostic Test
              </>
            )}
          </button>
        </div>

        {diagFeedback && (
          <div
            className={`rounded-lg border p-3 text-xs flex items-center gap-2 ${
              diagFeedback.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {diagFeedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span>{diagFeedback.message}</span>
          </div>
        )}
      </div>

      {/* Deployment Environment Variables Reference */}
      <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">
          {isHostinger ? "Hostinger SMTP" : "Resend API"} Environment Variables
        </h3>
        <p className="text-xs text-white/60">
          Configured in Vercel under Project Settings &rarr; Environment Variables (server-side
          only):
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/40">
                <th className="py-2 font-medium">Variable Key</th>
                <th className="py-2 font-medium">Expected Value</th>
                <th className="py-2 font-medium">Role</th>
                <th className="py-2 font-medium">Server Status</th>
              </tr>
            </thead>
            {isHostinger ? (
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                <tr>
                  <td className="py-2.5 text-amber-400">HOSTINGER_SMTP_HOST</td>
                  <td className="py-2.5 text-white/70">
                    {settings.hostingerSmtpHost || "smtp.hostinger.com"}
                  </td>
                  <td className="py-2.5 text-white/50">SMTP Host</td>
                  <td className="py-2.5 text-white/70">Defaulted / Env</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">HOSTINGER_EMAIL_USER</td>
                  <td className="py-2.5 text-white/70">frashioncart@frashioncart.com</td>
                  <td className="py-2.5 text-white/50">SMTP Username</td>
                  <td className="py-2.5 text-white/70">Defaulted / Env</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">HOSTINGER_EMAIL_PASSWORD</td>
                  <td className="py-2.5 text-white/70">••••••••</td>
                  <td className="py-2.5 text-white/50">SMTP Password</td>
                  <td
                    className={`py-2.5 ${settings.isApiKeyConfigured ? "text-emerald-400" : "text-rose-400"}`}
                  >
                    {settings.isApiKeyConfigured ? "Configured" : "Missing on Server"}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">HOSTINGER_REPLY_TO</td>
                  <td className="py-2.5 text-white/70">{settings.replyToEmail}</td>
                  <td className="py-2.5 text-white/50">Reply-To Header</td>
                  <td className="py-2.5 text-white/70">Active</td>
                </tr>
              </tbody>
            ) : (
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                <tr>
                  <td className="py-2.5 text-amber-400">EMAIL_API_KEY / RESEND_API_KEY</td>
                  <td className="py-2.5 text-white/70">re_••••••••</td>
                  <td className="py-2.5 text-white/50">Resend Auth Key</td>
                  <td
                    className={`py-2.5 ${settings.isApiKeyConfigured ? "text-emerald-400" : "text-rose-400"}`}
                  >
                    {settings.isApiKeyConfigured ? "Configured" : "Missing on Server"}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">EMAIL_FROM / RESEND_FROM_EMAIL</td>
                  <td className="py-2.5 text-white/70">{settings.senderEmail}</td>
                  <td className="py-2.5 text-white/50">Sender Identity</td>
                  <td className="py-2.5 text-emerald-400">Active</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">EMAIL_REPLY_TO / RESEND_REPLY_TO</td>
                  <td className="py-2.5 text-white/70">{settings.replyToEmail}</td>
                  <td className="py-2.5 text-white/50">Reply-To Header</td>
                  <td className="py-2.5 text-emerald-400">Active</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-amber-400">ACCOUNT_EMAIL_WEBHOOK_SECRET</td>
                  <td className="py-2.5 text-white/70">whsec_••••••••</td>
                  <td className="py-2.5 text-white/50">Svix Verification</td>
                  <td
                    className={`py-2.5 ${
                      settings.webhookStatus === "configured" ||
                      settings.webhookStatus === "verified"
                        ? "text-emerald-400"
                        : "text-amber-300"
                    }`}
                  >
                    {settings.webhookStatus === "configured" ||
                    settings.webhookStatus === "verified"
                      ? "Configured"
                      : "Not Configured"}
                  </td>
                </tr>
              </tbody>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
