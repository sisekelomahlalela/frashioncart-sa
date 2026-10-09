import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { Tag, Copy, Check, Sparkles, ShoppingBag } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/coupons")({
  head: () => ({ meta: [{ title: "Coupons & Offers — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <CouponsPage />
    </RequireRole>
  ),
});

type CouponOffer = {
  id: string;
  code: string;
  headline: string;
  description: string;
  minSpend: string;
  validUntil: string;
  discountBadge: string;
};

const AVAILABLE_COUPONS: CouponOffer[] = [
  {
    id: "c1",
    code: "WELCOME10",
    headline: "First Purchase Courtesy",
    description: "Enjoy 10% off your inaugural designer order across all independent South African studios.",
    minSpend: "No minimum spend",
    validUntil: "31 Dec 2026",
    discountBadge: "10% OFF",
  },
  {
    id: "c2",
    code: "FREESHIP",
    headline: "Complimentary SA Express Delivery",
    description: "Free door-to-door courier delivery to any address across all 9 provinces in South Africa.",
    minSpend: "Orders over R1,000",
    validUntil: "Ongoing",
    discountBadge: "FREE SHIPPING",
  },
  {
    id: "c3",
    code: "LUXE200",
    headline: "Spring Runway Privilege",
    description: "Take R200 off luxury bespoke garments and artisanal footwear collections.",
    minSpend: "Orders over R1,800",
    validUntil: "30 Nov 2026",
    discountBadge: "R200 OFF",
  },
];

function CouponsPage() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <AccountLayout title="Coupons & Offers">
      <div className="max-w-3xl space-y-8">
        <div>
          <p className="text-sm text-muted-foreground">
            Exclusive promotional codes, complimentary delivery perks, and seasonal designer privileges available for your account.
          </p>
        </div>

        <div className="grid gap-5">
          {AVAILABLE_COUPONS.map((coupon) => {
            const isCopied = copiedCode === coupon.code;
            return (
              <div
                key={coupon.id}
                className="border border-border p-6 bg-card flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden"
              >
                <div className="space-y-2 max-w-lg">
                  <div className="flex items-center gap-2">
                    <span className="bg-primary/10 text-primary px-2.5 py-0.5 text-[10px] uppercase tracking-widest font-semibold rounded-sm">
                      {coupon.discountBadge}
                    </span>
                    <span className="text-xs text-muted-foreground">Valid until {coupon.validUntil}</span>
                  </div>
                  <h3 className="font-display text-xl">{coupon.headline}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{coupon.description}</p>
                  <div className="text-[11px] text-muted-foreground font-medium pt-1">
                    Condition: {coupon.minSpend}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-stretch md:items-end gap-3 shrink-0">
                  <div className="border border-dashed border-border bg-secondary/50 px-4 py-2 text-center">
                    <span className="font-mono text-sm font-bold tracking-widest text-foreground block">
                      {coupon.code}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(coupon.code)}
                    className="inline-flex items-center justify-center gap-1.5 bg-foreground px-4 py-2.5 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium transition-opacity"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Code
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-widest underline underline-offset-4 hover:text-muted-foreground"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Shop Collections & Apply Code
          </Link>
        </div>
      </div>
    </AccountLayout>
  );
}
