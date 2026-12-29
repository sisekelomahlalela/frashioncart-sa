import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { Gift, Sparkles, CheckCircle2, ArrowRight } from "lucide-react";
import { useState } from "react";
import { useMessaging } from "@/lib/messaging-store";
import { formatZAR } from "@/lib/mock-data";

export const Route = createFileRoute("/account/gift-vouchers")({
  head: () => ({ meta: [{ title: "Gift Vouchers — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <GiftVouchersPage />
    </RequireRole>
  ),
});

function GiftVouchersPage() {
  const { walletBalance, redeemGiftVoucher } = useMessaging();
  const [voucherCode, setVoucherCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim()) return;

    setRedeeming(true);
    setMessage(null);

    const res = redeemGiftVoucher(voucherCode);
    setRedeeming(false);
    if (res.ok && res.amount) {
      setMessage({
        type: "success",
        text: `R${res.amount.toFixed(2)} Gift Voucher (${voucherCode.trim().toUpperCase()}) redeemed and persisted to your account wallet!`,
      });
      setVoucherCode("");
    } else {
      setMessage({
        type: "error",
        text:
          res.error ||
          "Invalid or already redeemed gift voucher code. Please check the code on your voucher.",
      });
    }
  };

  return (
    <AccountLayout title="Gift Vouchers">
      <div className="max-w-3xl space-y-10">
        <div>
          <p className="text-sm text-muted-foreground">
            Redeem digital luxury gift cards or check your store voucher balance for bespoke South African fashion acquisitions.
          </p>
        </div>

        {/* Voucher Balance Card */}
        <div className="border border-border p-6 bg-card flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 grid place-items-center text-primary">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <div className="eyebrow">Active Voucher Balance</div>
              <div className="font-display text-3xl mt-0.5">{formatZAR(walletBalance)}</div>
            </div>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest bg-foreground text-background px-5 py-3 hover:opacity-90 font-medium"
          >
            Use at Checkout <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {message && (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={`p-4 text-xs flex items-center gap-2 border ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-destructive/30 bg-destructive/5 text-destructive"
            }`}
          >
            {message.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>{message.text}</span>
          </div>
        )}

        {/* Redeem Form */}
        <form onSubmit={handleRedeem} className="border border-border p-6 bg-card space-y-5">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-xl">Redeem a Gift Voucher</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Enter the voucher code sent to your email or gift certificate card</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              placeholder="e.g. GIFT500 or FC-GIFT-XXXX-XXXX"
              className="flex-1 border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground uppercase font-mono"
              required
            />
            <button
              type="submit"
              disabled={redeeming}
              className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium whitespace-nowrap"
            >
              {redeeming ? "Verifying…" : "Redeem Voucher"}
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Official gift voucher codes are issued during seasonal promotions or customer gift orders.
          </p>
        </form>

        {/* Gift Card FAQ */}
        <div className="border border-border p-6 bg-muted/10 text-xs text-muted-foreground space-y-3">
          <div className="font-medium text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Gift Voucher Terms
          </div>
          <ul className="list-disc list-inside space-y-1.5 leading-relaxed">
            <li>FrashionCart gift vouchers are valid for 3 years from date of issue in compliance with South African Consumer Protection regulations.</li>
            <li>Can be applied across all garments, footwear, and accessories from any designer storefront.</li>
            <li>Gift vouchers are non-refundable and cannot be exchanged for cash.</li>
          </ul>
        </div>
      </div>
    </AccountLayout>
  );
}
