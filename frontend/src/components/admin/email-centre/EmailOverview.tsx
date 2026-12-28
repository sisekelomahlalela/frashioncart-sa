import { useMemo, useState } from "react";
import { useEmailCentre } from "@/lib/email-store";
import {
  Mail,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ArrowUpRight,
  Send,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Eye,
  SlidersHorizontal,
} from "lucide-react";

export function EmailOverview({
  onNavigate,
  onInspectEmail,
}: {
  onNavigate: (tab: "overview" | "compose" | "templates" | "activity" | "transactional" | "settings") => void;
  onInspectEmail: (emailId: string) => void;
}) {
  const { emails, templates, settings } = useEmailCentre();
  const [dateRange, setDateRange] = useState<"all" | "today" | "7days" | "30days">("all");

  const filteredEmails = useMemo(() => {
    const now = new Date();
    return emails.filter((em) => {
      const emDate = new Date(em.createdAt);
      if (dateRange === "today") {
        return emDate.toDateString() === now.toDateString();
      }
      if (dateRange === "7days") {
        return now.getTime() - emDate.getTime() <= 7 * 86400000;
      }
      if (dateRange === "30days") {
        return now.getTime() - emDate.getTime() <= 30 * 86400000;
      }
      return true;
    });
  }, [emails, dateRange]);

  const stats = useMemo(() => {
    const total = filteredEmails.length;
    const delivered = filteredEmails.filter((e) => e.status === "delivered").length;
    const accepted = filteredEmails.filter((e) => e.status === "accepted").length;
    const requested = filteredEmails.filter((e) => e.status === "requested").length;
    const bounced = filteredEmails.filter((e) => e.status === "bounced").length;
    const failed = filteredEmails.filter((e) => e.status === "failed").length;
    const complained = filteredEmails.filter((e) => e.status === "complained").length;

    const deliveryRate = total > 0 ? Math.round(((delivered + accepted) / total) * 100) : 100;

    return { total, delivered, accepted, requested, bounced, failed, complained, deliveryRate };
  }, [filteredEmails]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
            <Sparkles className="h-3.5 w-3.5" />
            Infrastructure & Delivery Analytics
          </div>
          <h2 className="text-xl font-bold text-white mt-1">Email Centre Dashboard</h2>
          <p className="text-xs text-white/60">
            Real-time delivery performance for{" "}
            <span className="text-amber-400 font-mono">{settings.sendingDomain}</span> via{" "}
            <span className="text-white font-medium">{settings.provider}</span>{" "}
            <span
              className={`ml-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                settings.connectionStatus === "working"
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : settings.connectionStatus === "failed"
                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                    : "bg-white/5 text-white/50 border border-white/10"
              }`}
            >
              {settings.connectionStatus === "working"
                ? "Gateway Connected"
                : settings.connectionStatus === "failed"
                  ? "Gateway Needs Attention"
                  : "Not Tested"}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/10 bg-[#161616] p-1 text-xs">
            {(
              [
                { id: "all", label: "All Time" },
                { id: "today", label: "Today" },
                { id: "7days", label: "7 Days" },
                { id: "30days", label: "30 Days" },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setDateRange(id)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  dateRange === id
                    ? "bg-amber-500 text-black font-semibold shadow-xs"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => onNavigate("compose")}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-amber-400 transition-colors shadow-md shadow-amber-500/10 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Compose
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Requested */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-4">
          <div className="flex items-center justify-between text-white/50 text-xs">
            <span>Total Sent</span>
            <Mail className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white font-mono">{stats.total}</div>
          <div className="text-[10px] text-white/40 mt-1">Dispatched requests</div>
        </div>

        {/* Delivered */}
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between text-emerald-400 text-xs">
            <span>Delivered</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400 font-mono">{stats.delivered}</div>
          <div className="text-[10px] text-emerald-400/60 mt-1">Confirmed inbox receipt</div>
        </div>

        {/* Accepted by Provider */}
        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
          <div className="flex items-center justify-between text-blue-400 text-xs">
            <span>Accepted</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-400 font-mono">{stats.accepted}</div>
          <div className="text-[10px] text-blue-400/60 mt-1">Queued at {settings.provider}</div>
        </div>

        {/* Bounced */}
        <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-4">
          <div className="flex items-center justify-between text-orange-400 text-xs">
            <span>Bounced</span>
            <AlertTriangle className="h-3.5 w-3.5 text-orange-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-orange-400 font-mono">{stats.bounced}</div>
          <div className="text-[10px] text-orange-400/60 mt-1">Invalid mailboxes</div>
        </div>

        {/* Failed */}
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
          <div className="flex items-center justify-between text-rose-400 text-xs">
            <span>Failed</span>
            <XCircle className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400 font-mono">{stats.failed}</div>
          <div className="text-[10px] text-rose-400/60 mt-1">Rejected or network error</div>
        </div>

        {/* Delivery Rate */}
        <div className="rounded-xl border border-white/10 bg-[#161616] p-4">
          <div className="flex items-center justify-between text-white/50 text-xs">
            <span>Success Rate</span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white font-mono">{stats.deliveryRate}%</div>
          <div className="text-[10px] text-emerald-400 mt-1">High deliverability</div>
        </div>
      </div>

      {/* Quick Action Navigation Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        <div
          onClick={() => onNavigate("compose")}
          className="rounded-xl border border-white/10 bg-[#161616] p-5 hover:border-amber-500/40 hover:bg-white/[0.02] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 grid place-items-center text-amber-400">
              <Send className="h-4 w-4" />
            </div>
            <ArrowUpRight className="h-4 w-4 text-white/40 group-hover:text-amber-400 transition-colors" />
          </div>
          <h3 className="text-sm font-semibold text-white mt-3 group-hover:text-amber-400 transition-colors">
            Compose & Send Email
          </h3>
          <p className="text-xs text-white/60 mt-1">
            Dispatch individual messages, customer alerts, or send branded test emails.
          </p>
        </div>

        <div
          onClick={() => onNavigate("templates")}
          className="rounded-xl border border-white/10 bg-[#161616] p-5 hover:border-amber-500/40 hover:bg-white/[0.02] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 grid place-items-center text-emerald-400">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <ArrowUpRight className="h-4 w-4 text-white/40 group-hover:text-emerald-400 transition-colors" />
          </div>
          <h3 className="text-sm font-semibold text-white mt-3 group-hover:text-emerald-400 transition-colors">
            Branded Email Templates ({templates.length})
          </h3>
          <p className="text-xs text-white/60 mt-1">
            Inspect, customize copy, preview luxury layouts, and publish revisions.
          </p>
        </div>

        <div
          onClick={() => onNavigate("settings")}
          className="rounded-xl border border-white/10 bg-[#161616] p-5 hover:border-amber-500/40 hover:bg-white/[0.02] transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-lg bg-purple-500/10 border border-purple-500/20 grid place-items-center text-purple-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <ArrowUpRight className="h-4 w-4 text-white/40 group-hover:text-purple-400 transition-colors" />
          </div>
          <h3 className="text-sm font-semibold text-white mt-3 group-hover:text-purple-400 transition-colors">
            {settings.provider} &amp; Gateway Diagnostics
          </h3>
          <p className="text-xs text-white/60 mt-1">
            Verify domain records, test API connection, and inspect webhook endpoints.
          </p>
        </div>
      </div>

      {/* Recent Email Activity Feed */}
      <div className="rounded-xl border border-white/10 bg-[#161616] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Recent Email Activity</h3>
            <p className="text-xs text-white/50">Latest transactional and administrative transmissions.</p>
          </div>
          <button
            onClick={() => onNavigate("activity")}
            className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer flex items-center gap-1"
          >
            View Full Activity Log &rarr;
          </button>
        </div>

        {filteredEmails.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/10 p-8 text-center text-white/50 text-xs">
            No email transmissions recorded in this period.
          </div>
        ) : (
          <div className="divide-y divide-white/5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-white/40 border-b border-white/10 pb-2">
                  <th className="py-2.5 font-medium">Status</th>
                  <th className="py-2.5 font-medium">Recipient</th>
                  <th className="py-2.5 font-medium">Subject</th>
                  <th className="py-2.5 font-medium">Category</th>
                  <th className="py-2.5 font-medium">Provider ID</th>
                  <th className="py-2.5 font-medium">Time</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEmails.slice(0, 6).map((em) => (
                  <tr key={em.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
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
                    <td className="py-3 font-medium text-white max-w-[160px] truncate">
                      {em.toName ? (
                        <div>
                          <div>{em.toName}</div>
                          <div className="text-[10px] text-white/40">{em.to}</div>
                        </div>
                      ) : (
                        em.to
                      )}
                    </td>
                    <td className="py-3 text-white/80 max-w-[220px] truncate font-medium">
                      {em.subject}
                    </td>
                    <td className="py-3 text-white/50 capitalize">{em.category}</td>
                    <td className="py-3 text-[10px] font-mono text-white/40">
                      {em.providerMessageId || "—"}
                    </td>
                    <td className="py-3 text-white/40 text-[11px] whitespace-nowrap">
                      {new Date(em.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => onInspectEmail(em.id)}
                        className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[11px] text-white/70 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
