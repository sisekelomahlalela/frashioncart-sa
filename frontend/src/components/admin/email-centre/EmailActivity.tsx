import { useEffect, useMemo, useState } from "react";
import { useEmailCentre } from "@/lib/email-store";
import type { EmailCategory, EmailRecord, EmailStatus } from "@shared/types/email";
import {
  Search,
  Filter,
  Eye,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  X,
  Send,
  Mail,
  RefreshCw,
} from "lucide-react";

export function EmailActivity({
  selectedEmailId,
  onClearSelection,
}: {
  selectedEmailId?: string | null;
  onClearSelection?: () => void;
}) {
  const { emails, retryEmail, simulateWebhookEvent } = useEmailCentre();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<EmailStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<EmailCategory | "all">("all");
  const [inspectedEmailId, setInspectedEmailId] = useState<string | null>(selectedEmailId || null);
  const [retryFeedback, setRetryFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (selectedEmailId) setInspectedEmailId(selectedEmailId);
  }, [selectedEmailId]);

  const filteredEmails = useMemo(() => {
    return emails.filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTo = e.to.toLowerCase().includes(q) || (e.toName && e.toName.toLowerCase().includes(q));
        const matchSubj = e.subject.toLowerCase().includes(q);
        const matchId = e.id.toLowerCase().includes(q);
        const matchProviderId = e.providerMessageId?.toLowerCase().includes(q);
        const matchTpl = e.templateId?.toLowerCase().includes(q) || e.templateName?.toLowerCase().includes(q);
        if (!matchTo && !matchSubj && !matchId && !matchProviderId && !matchTpl) return false;
      }
      return true;
    });
  }, [emails, statusFilter, categoryFilter, searchQuery]);

  const inspectedEmail = useMemo(() => {
    return emails.find((e) => e.id === inspectedEmailId) || null;
  }, [emails, inspectedEmailId]);

  const handleRetry = async (id: string) => {
    setRetryFeedback(null);
    const res = await retryEmail(id);
    if (res.ok) {
      setRetryFeedback({ type: "success", message: "Message re-dispatched and accepted by gateway." });
      setTimeout(() => setRetryFeedback(null), 3500);
    } else {
      setRetryFeedback({ type: "error", message: res.error || "Retry dispatch failed." });
    }
  };

  const closeInspector = () => {
    setInspectedEmailId(null);
    if (onClearSelection) onClearSelection();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Search / Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
            <Mail className="h-3.5 w-3.5" />
            Comprehensive Delivery Audit Log
          </div>
          <h2 className="text-xl font-bold text-white mt-1">Email Activity</h2>
          <p className="text-xs text-white/60">
            Searchable log of all transactional, alert, and testing transmissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recipient, subject, ID..."
              className="w-56 rounded-lg border border-white/10 bg-[#161616] pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EmailStatus | "all")}
            className="rounded-lg border border-white/10 bg-[#161616] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses ({emails.length})</option>
            <option value="delivered">Delivered</option>
            <option value="accepted">Accepted (Gateway)</option>
            <option value="requested">Requested</option>
            <option value="bounced">Bounced</option>
            <option value="failed">Failed</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EmailCategory | "all")}
            className="rounded-lg border border-white/10 bg-[#161616] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="order">Orders</option>
            <option value="seller">Sellers</option>
            <option value="customer">Customer</option>
            <option value="security">Security</option>
            <option value="admin">Admin Alerts</option>
            <option value="custom">Custom</option>
          </select>
        </div>
      </div>

      {/* Activity Table */}
      <div className="rounded-xl border border-white/10 bg-[#161616] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#111] text-white/50">
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Recipient</th>
                <th className="py-3 px-4 font-medium">Subject</th>
                <th className="py-3 px-4 font-medium">Template / Category</th>
                <th className="py-3 px-4 font-medium">Provider Message ID</th>
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredEmails.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-white/40">
                    No email transmissions match the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredEmails.map((em) => (
                  <tr
                    key={em.id}
                    className={`hover:bg-white/[0.02] transition-colors ${
                      inspectedEmailId === em.id ? "bg-amber-500/[0.03]" : ""
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                          em.status === "delivered"
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : em.status === "accepted"
                              ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                              : em.status === "bounced"
                                ? "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                                : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                        }`}
                      >
                        {em.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 max-w-[180px] truncate">
                      {em.toName ? (
                        <div>
                          <div className="font-semibold text-white">{em.toName}</div>
                          <div className="text-[10px] text-white/40 truncate">{em.to}</div>
                        </div>
                      ) : (
                        <div className="font-medium text-white">{em.to}</div>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-[240px]">
                      <div className="font-medium text-white/90 truncate">{em.subject}</div>
                      {em.isTest && (
                        <span className="inline-block rounded bg-amber-500/20 px-1 text-[9px] font-mono text-amber-300 mr-1">
                          TEST
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-white/80 text-[11px] truncate max-w-[140px]">
                        {em.templateName || "Custom"}
                      </div>
                      <div className="text-[10px] text-white/40 capitalize">{em.category}</div>
                    </td>

                    <td className="py-3 px-4 font-mono text-[10px] text-white/40 whitespace-nowrap">
                      {em.providerMessageId || "—"}
                    </td>

                    <td className="py-3 px-4 text-white/50 text-[11px] whitespace-nowrap">
                      {new Date(em.createdAt).toLocaleString("en-ZA", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => setInspectedEmailId(em.id)}
                        className="inline-flex items-center gap-1 rounded border border-white/10 px-2.5 py-1 text-xs text-white/80 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over Inspection Drawer */}
      {inspectedEmail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[#141414] border-l border-white/10 h-full overflow-y-auto flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="border-b border-white/10 bg-[#181818] p-5 flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 grid place-items-center text-amber-400">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Transmission Record</h3>
                  <div className="text-[10px] font-mono text-white/40">{inspectedEmail.id}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {inspectedEmail.status === "failed" && (
                  <button
                    onClick={() => handleRetry(inspectedEmail.id)}
                    className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1 text-xs font-semibold text-black hover:bg-amber-400 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry Send
                  </button>
                )}
                <button
                  onClick={closeInspector}
                  className="rounded p-1.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Retry Feedback */}
            {retryFeedback && (
              <div
                className={`border-b px-5 py-2 text-xs font-semibold flex items-center gap-2 ${
                  retryFeedback.type === "success"
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/20 text-rose-300"
                }`}
              >
                {retryFeedback.type === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                )}
                {retryFeedback.message}
              </div>
            )}

            {/* Drawer Body */}
            <div className="p-6 space-y-6 flex-1">
              {/* Delivery Status Card */}
              <div className="rounded-xl border border-white/10 bg-[#181818] p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-white/40 uppercase tracking-widest font-semibold">
                    Current Verified Status
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        inspectedEmail.status === "delivered"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : inspectedEmail.status === "accepted"
                            ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                            : inspectedEmail.status === "bounced"
                              ? "bg-orange-500/15 text-orange-300 border border-orange-500/30"
                              : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                      }`}
                    >
                      {inspectedEmail.status === "delivered" && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {inspectedEmail.status}
                    </span>
                    {inspectedEmail.deliveredAt && (
                      <span className="text-[11px] text-white/40">
                        at {new Date(inspectedEmail.deliveredAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right font-mono text-[11px] text-white/50">
                  <div>Provider Message ID:</div>
                  <div className="text-white font-semibold">{inspectedEmail.providerMessageId || "None"}</div>
                </div>
              </div>

              {inspectedEmail.failureReason && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <div>
                    <div className="font-semibold">Failure Reason</div>
                    <div className="mt-0.5 text-rose-200/90">{inspectedEmail.failureReason}</div>
                  </div>
                </div>
              )}

              {/* Metadata Details Grid */}
              <div className="rounded-xl border border-white/10 bg-[#161616] p-4 text-xs space-y-2.5">
                <div className="grid grid-cols-3 border-b border-white/5 pb-2">
                  <span className="text-white/40">Recipient To:</span>
                  <span className="col-span-2 text-white font-medium">
                    {inspectedEmail.toName ? `${inspectedEmail.toName} <${inspectedEmail.to}>` : inspectedEmail.to}
                  </span>
                </div>
                <div className="grid grid-cols-3 border-b border-white/5 pb-2">
                  <span className="text-white/40">From Address:</span>
                  <span className="col-span-2 text-white font-mono text-[11px]">{inspectedEmail.from}</span>
                </div>
                <div className="grid grid-cols-3 border-b border-white/5 pb-2">
                  <span className="text-white/40">Reply-To:</span>
                  <span className="col-span-2 text-white font-mono text-[11px]">{inspectedEmail.replyTo}</span>
                </div>
                <div className="grid grid-cols-3 border-b border-white/5 pb-2">
                  <span className="text-white/40">Subject:</span>
                  <span className="col-span-2 text-amber-400 font-semibold">{inspectedEmail.subject}</span>
                </div>
                <div className="grid grid-cols-3 border-b border-white/5 pb-2">
                  <span className="text-white/40">Template ID:</span>
                  <span className="col-span-2 font-mono text-white/70">{inspectedEmail.templateId || "None (Custom)"}</span>
                </div>
                <div className="grid grid-cols-3">
                  <span className="text-white/40">Category:</span>
                  <span className="col-span-2 text-white capitalize">{inspectedEmail.category}</span>
                </div>
              </div>

              {/* Delivery Events Timeline */}
              <div>
                <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-3">
                  Delivery Event Trail
                </h4>
                <div className="rounded-xl border border-white/10 bg-[#161616] p-4 space-y-4">
                  {inspectedEmail.events.map((ev, idx) => (
                    <div key={ev.id || idx} className="flex items-start gap-3 relative">
                      {idx < inspectedEmail.events.length - 1 && (
                        <div className="absolute left-2.5 top-6 bottom-[-16px] w-[1px] bg-white/10" />
                      )}
                      <div
                        className={`h-5 w-5 rounded-full grid place-items-center shrink-0 z-10 ${
                          ev.type === "email.delivered"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : ev.type === "email.sent"
                              ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                              : ev.type === "email.bounced"
                                ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                                : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        }`}
                      >
                        <div className="h-1.5 w-1.5 rounded-full bg-current" />
                      </div>
                      <div className="text-xs flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white uppercase text-[11px] font-mono">
                            {ev.type}
                          </span>
                          <span className="text-[10px] text-white/40">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        {ev.details && <p className="text-white/60 text-[11px] mt-0.5">{ev.details}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Webhook Event Simulation Testing Controls */}
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> Webhook Event Simulation
                  </div>
                  <span className="text-[10px] text-white/40">Diagnostic tool</span>
                </div>
                <p className="text-[11px] text-white/60">
                  Simulate incoming Resend webhook payload to verify event processing:
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() =>
                      simulateWebhookEvent(
                        inspectedEmail.id,
                        "email.delivered",
                        "Simulated webhook: Delivery confirmed by destination mail server (250 OK).",
                      )
                    }
                    className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                  >
                    Mark Delivered (Webhook)
                  </button>
                  <button
                    onClick={() =>
                      simulateWebhookEvent(
                        inspectedEmail.id,
                        "email.bounced",
                        "Simulated webhook: 550 5.1.1 User unknown mailbox.",
                      )
                    }
                    className="rounded border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-[11px] font-medium text-orange-300 hover:bg-orange-500/20 transition-colors cursor-pointer"
                  >
                    Simulate Hard Bounce
                  </button>
                  <button
                    onClick={() =>
                      simulateWebhookEvent(
                        inspectedEmail.id,
                        "email.complained",
                        "Simulated webhook: Recipient marked email as spam.",
                      )
                    }
                    className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                  >
                    Simulate Spam Complaint
                  </button>
                </div>
              </div>

              {/* Rendered HTML Content */}
              <div>
                <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-2">
                  Transmitted HTML Message
                </h4>
                <div className="rounded-xl border border-white/10 bg-[#0c0c0c] overflow-hidden">
                  <iframe
                    title="Rendered Email Source"
                    srcDoc={inspectedEmail.html}
                    className="w-full h-80 border-0 bg-transparent"
                    sandbox="allow-same-origin"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
