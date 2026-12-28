import { useState } from "react";
import { useEmailCentre } from "@/lib/email-store";
import {
  Zap,
  CheckCircle2,
  AlertTriangle,
  Send,
  Truck,
  RotateCcw,
  Building2,
  CreditCard,
  UserCheck,
  ShieldCheck,
  Package,
} from "lucide-react";

export function EmailTransactional({
  onViewActivity,
}: {
  onViewActivity: (emailId?: string) => void;
}) {
  const { sendTestEmail, settings } = useEmailCentre();
  const [activeDispatch, setActiveDispatch] = useState<string | null>(null);
  const [testRecipientOverride, setTestRecipientOverride] = useState(settings.replyToEmail || "");
  const [dispatchFeedback, setDispatchFeedback] = useState<{
    type: "success" | "error";
    name: string;
    message: string;
    emailId?: string;
  } | null>(null);

  const transactionalHooks = [
    {
      id: "customer_welcome",
      title: "Customer Registration Welcome",
      event: "User Signs Up or Completes Storefront Onboarding",
      category: "Customer",
      icon: UserCheck,
      description:
        "Dispatches an invitation with curated designer benefits and account portal link.",
      sampleRecipient: "thandeka.mthembu@gmail.com",
    },
    {
      id: "order_confirmation",
      title: "Order Placed & Confirmed",
      event: "Order successfully persisted with multi-vendor items",
      category: "Orders",
      icon: Package,
      description:
        "Sends itemized order summary, delivery destination, and designer fulfillment details.",
      sampleRecipient: "customer@gmail.com",
    },
    {
      id: "payment_success",
      title: "Payment Received & Cleared",
      event: "PayFast Instant EFT or Card payment authorization verified",
      category: "Finance",
      icon: CreditCard,
      description:
        "Delivers verified VAT payment receipt, gateway reference number, and confirmation.",
      sampleRecipient: "customer@gmail.com",
    },
    {
      id: "order_shipped",
      title: "Shipment Dispatched with Tracking",
      event: "Seller/Admin attaches waybill and marks item shipped",
      category: "Fulfillment",
      icon: Truck,
      description:
        "Sends courier details (RAM, The Courier Guy), waybill tracking code, and arrival estimate.",
      sampleRecipient: "customer@gmail.com",
    },
    {
      id: "return_requested",
      title: "Return / Dispute Logged",
      event: "Customer submits return request for an order item",
      category: "Returns",
      icon: RotateCcw,
      description:
        "Confirms return request receipt, details item return policy, and QA review timeframe.",
      sampleRecipient: "customer@gmail.com",
    },
    {
      id: "refund_completed",
      title: "Refund Processed",
      event: "Admin confirms and executes item refund",
      category: "Finance",
      icon: CheckCircle2,
      description:
        "Notifies customer of refund transaction reference and bank clearance timing.",
      sampleRecipient: "customer@gmail.com",
    },
    {
      id: "seller_app_received",
      title: "Brand Application Submitted",
      event: "Designer submits merchant onboarding portfolio",
      category: "Sellers",
      icon: Building2,
      description:
        "Acknowledges brand application and initiates 48-hour curation review.",
      sampleRecipient: "designer@richmnisi.com",
    },
    {
      id: "seller_app_approved",
      title: "Brand Application Approved",
      event: "Admin approves designer onboarding portfolio",
      category: "Sellers",
      icon: ShieldCheck,
      description:
        "Delivers merchant credentials, storefront link, and collection upload access.",
      sampleRecipient: "designer@richmnisi.com",
    },
    {
      id: "admin_new_seller_app",
      title: "Admin Alert: New Merchant Application",
      event: "New designer application submitted to marketplace",
      category: "Admin Alerts",
      icon: Zap,
      description:
        "Alerts the internal administrative curation team for immediate review.",
      sampleRecipient: "support@frashioncart.com",
    },
  ];

  const triggerWorkflow = async (hook: (typeof transactionalHooks)[0]) => {
    const targetRecipient = testRecipientOverride.trim() || hook.sampleRecipient;
    setActiveDispatch(hook.id);
    setDispatchFeedback(null);
    const res = await sendTestEmail({
      to: targetRecipient,
      templateId: hook.id,
    });
    setActiveDispatch(null);

    if (res.ok) {
      setDispatchFeedback({
        type: "success",
        name: hook.title,
        message: `Triggered "${hook.title}" to ${targetRecipient}.`,
        emailId: res.id,
      });
      setTimeout(() => setDispatchFeedback(null), 5000);
    } else {
      setDispatchFeedback({
        type: "error",
        name: hook.title,
        message: res.error || `Failed to trigger "${hook.title}".`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
            <Zap className="h-3.5 w-3.5" />
            Automated Marketplace Triggers
          </div>
          <h2 className="text-xl font-bold text-white mt-1">Transactional Notifications</h2>
          <p className="text-xs text-white/60">
            Event-driven email workflows connected directly to marketplace business logic.
          </p>
        </div>

        <div className="w-full sm:w-72">
          <label className="block text-[10px] uppercase tracking-wider text-white/50 mb-1">
            Test Recipient Email
          </label>
          <input
            type="email"
            value={testRecipientOverride}
            onChange={(e) => setTestRecipientOverride(e.target.value)}
            placeholder="recipient@domain.co.za"
            className="w-full rounded-lg border border-white/10 bg-[#161616] px-3 py-1.5 text-xs text-white placeholder:text-white/30 focus:border-amber-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Feedback Alert */}
      {dispatchFeedback && (
        <div
          className={`flex items-center justify-between rounded-lg border p-4 text-xs ${
            dispatchFeedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {dispatchFeedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span>{dispatchFeedback.message}</span>
          </div>
          {dispatchFeedback.emailId && (
            <button
              onClick={() => onViewActivity(dispatchFeedback.emailId)}
              className="text-emerald-400 underline font-semibold hover:text-emerald-300 cursor-pointer shrink-0 ml-3"
            >
              Inspect in Activity &rarr;
            </button>
          )}
        </div>
      )}

      {/* Triggers List */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {transactionalHooks.map((hook) => {
          const Icon = hook.icon;
          const isTriggering = activeDispatch === hook.id;

          return (
            <div
              key={hook.id}
              className="rounded-xl border border-white/10 bg-[#161616] p-5 flex flex-col justify-between hover:border-amber-500/30 transition-colors group"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 grid place-items-center text-amber-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70">
                    {hook.category}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-white mt-3 group-hover:text-amber-400 transition-colors">
                  {hook.title}
                </h3>
                <div className="text-[11px] text-amber-400/90 font-medium mt-1">
                  Trigger: {hook.event}
                </div>
                <p className="text-xs text-white/50 mt-2 leading-relaxed">{hook.description}</p>
              </div>

              <div className="mt-5 border-t border-white/10 pt-3 flex items-center justify-between">
                <span className="text-[10px] text-white/40 font-mono truncate max-w-[140px]">
                  {testRecipientOverride.trim() || hook.sampleRecipient}
                </span>

                <button
                  type="button"
                  disabled={isTriggering}
                  onClick={() => triggerWorkflow(hook)}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  {isTriggering ? "Sending..." : "Test Trigger"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
