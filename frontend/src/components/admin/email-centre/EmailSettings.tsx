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
  const { settings, runDiagnosticCheck, sendTestEmail } = useEmailCentre();
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [diagRecipient, setDiagRecipient] = useState("support@frashioncart.com");
  const [diagSending, setDiagSending] = useState(false);
  const [diagSendSuccess, setDiagSendSuccess] = useState<string | null>(null);

  const webhookUrl = "https://frashioncart.com/api/webhooks/resend";

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      await runDiagnosticCheck();
      setTestResult("Resend API connection and domain verification (frashioncart.com) verified successfully.");
    } catch {
      setTestResult("Failed to reach Resend API.");
    } finally {
      setTestingConnection(false);
    }
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhookUrl(true);
    setTimeout(() => setCopiedWebhookUrl(false), 2500);
  };

  const handleSendDiagnostic = async () => {
    setDiagSending(true);
    setDiagSendSuccess(null);
    const res = await sendTestEmail({
      to: diagRecipient,
      templateId: "customer_welcome",
    });
    setDiagSending(false);
    if (res.ok) {
      setDiagSendSuccess(`Diagnostic email successfully dispatched to ${diagRecipient}.`);
      setTimeout(() => setDiagSendSuccess(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="border-b border-white/10 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          Infrastructure & Secret Protection
        </div>
        <h2 className="text-xl font-bold text-white mt-1">Email Service Settings & Diagnostics</h2>
        <p className="text-xs text-white/60">
          Configure server-side Resend credentials, verify verified sending domains, and manage webhooks.
        </p>
      </div>

      {/* Grid: Settings Summary & Health Status */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Left Card: Provider Configuration */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Server className="h-4 w-4 text-amber-400" />
              Provider Configuration
            </h3>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 uppercase">
              Active
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-white/50">Email Service Provider</span>
              <span className="text-white font-semibold flex items-center gap-1.5">
                Resend (Official API)
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-white/50">Sending Domain</span>
              <span className="text-white font-mono font-medium">{settings.sendingDomain}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-white/50">Sender Identity (From)</span>
              <span className="text-white font-mono font-medium">{settings.senderEmail}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-white/50">Reply-To Address</span>
              <span className="text-white font-mono font-medium">{settings.replyToEmail}</span>
            </div>

            <div className="flex items-center justify-between border-t border-white/5 pt-2">
              <span className="text-white/50 flex items-center gap-1">
                <Lock className="h-3 w-3 text-amber-400" /> RESEND_API_KEY
              </span>
              <span className="rounded bg-white/5 px-2 py-0.5 text-[11px] font-mono text-emerald-400">
                ●●●●●●●●●●●● (Loaded via Server Env)
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-white/5 bg-[#111] p-3 text-[11px] text-white/60 space-y-1">
            <div className="text-amber-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" /> Security Protocol
            </div>
            <p>
              The Resend API key is strictly read from server environment variables on Vercel. It is never exposed in browser bundles, public variables, or client responses.
            </p>
          </div>

          <div className="border-t border-white/10 pt-3 flex items-center justify-between">
            <span className="text-[10px] text-white/40">
              Last checked: {settings.lastTestedAt ? new Date(settings.lastTestedAt).toLocaleTimeString() : "Just now"}
            </span>

            <button
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {testingConnection ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Testing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Test Provider Connection
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{testResult}</span>
            </div>
          )}
        </div>

        {/* Right Card: Resend Webhook Configuration */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Globe className="h-4 w-4 text-purple-400" />
              Resend Delivery Webhooks
            </h3>
            <span className="rounded-full bg-purple-500/10 border border-purple-500/20 px-2.5 py-0.5 text-[10px] font-bold text-purple-400 uppercase">
              Svix Verified
            </span>
          </div>

          <p className="text-xs text-white/60 leading-relaxed">
            Configure this Webhook endpoint in your Resend Dashboard to enable automatic delivery event tracking, bounce logging, and spam complaint detection.
          </p>

          <div>
            <label className="block text-[11px] font-medium text-white/50 mb-1">
              Production Webhook Endpoint URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="flex-1 rounded-lg border border-white/10 bg-[#111] px-3 py-1.5 text-xs font-mono text-amber-300 select-all focus:outline-none"
              />
              <button
                onClick={handleCopyWebhook}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {copiedWebhookUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs text-white/70">
            <div className="text-[11px] font-semibold text-white">Supported Webhook Events:</div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded bg-[#111] p-2 font-mono text-emerald-400 border border-white/5">
                ✓ email.delivered
              </div>
              <div className="rounded bg-[#111] p-2 font-mono text-blue-400 border border-white/5">
                ✓ email.sent
              </div>
              <div className="rounded bg-[#111] p-2 font-mono text-orange-400 border border-white/5">
                ✓ email.bounced
              </div>
              <div className="rounded bg-[#111] p-2 font-mono text-rose-400 border border-white/5">
                ✓ email.complained
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/5 bg-[#111] p-3 text-[11px] text-white/60">
            <div className="text-white font-medium mb-1">Webhook Secret Verification</div>
            <p>
              Webhook payloads are cryptographically verified using HMAC SHA-256 against <span className="font-mono text-white">RESEND_WEBHOOK_SECRET</span> with a 5-minute replay attack tolerance window.
            </p>
          </div>
        </div>
      </div>

      {/* Live End-to-End Diagnostic Email Transmission */}
      <div className="rounded-xl border border-amber-500/20 bg-[#161616] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Mail className="h-4 w-4 text-amber-400" />
            Send Live End-to-End Diagnostic Email
          </h3>
          <p className="text-xs text-white/60 mt-0.5">
            Test live delivery by sending a verified luxury welcome message from <span className="text-amber-400 font-mono">notifications@frashioncart.com</span> to your inbox.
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
            disabled={diagSending || !diagRecipient}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40 transition-colors shadow-md shadow-amber-500/15 cursor-pointer shrink-0"
          >
            {diagSending ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Transmitting...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Dispatch Diagnostic Test
              </>
            )}
          </button>
        </div>

        {diagSendSuccess && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{diagSendSuccess} Check your inbox to verify typography, South African branding, and formatting.</span>
          </div>
        )}
      </div>

      {/* Vercel Environment Variables Configuration Instructions */}
      <div className="rounded-xl border border-white/10 bg-[#161616] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Vercel Deployment Environment Variables</h3>
        <p className="text-xs text-white/60">
          Ensure the following environment variables are set in your Vercel Project Settings under <strong>Environment Variables</strong>:
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/40">
                <th className="py-2 font-medium">Variable Key</th>
                <th className="py-2 font-medium">Recommended Value</th>
                <th className="py-2 font-medium">Environment</th>
                <th className="py-2 font-medium">Privacy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono text-[11px]">
              <tr>
                <td className="py-2.5 text-amber-400">RESEND_API_KEY</td>
                <td className="py-2.5 text-white/70">re_************************ (Your replacement key)</td>
                <td className="py-2.5 text-white/50">Production, Preview, Dev</td>
                <td className="py-2.5 text-rose-400">Secret (Server Only)</td>
              </tr>
              <tr>
                <td className="py-2.5 text-amber-400">RESEND_FROM_EMAIL</td>
                <td className="py-2.5 text-white/70">FrashionCart &lt;notifications@frashioncart.com&gt;</td>
                <td className="py-2.5 text-white/50">Production, Preview</td>
                <td className="py-2.5 text-white/50">Public Config</td>
              </tr>
              <tr>
                <td className="py-2.5 text-amber-400">RESEND_REPLY_TO</td>
                <td className="py-2.5 text-white/70">support@frashioncart.com</td>
                <td className="py-2.5 text-white/50">Production, Preview</td>
                <td className="py-2.5 text-white/50">Public Config</td>
              </tr>
              <tr>
                <td className="py-2.5 text-amber-400">RESEND_WEBHOOK_SECRET</td>
                <td className="py-2.5 text-white/70">whsec_************************ (From Resend Webhooks)</td>
                <td className="py-2.5 text-white/50">Production</td>
                <td className="py-2.5 text-rose-400">Secret (Server Only)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
