import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { FileText, ShieldCheck, Scale, Truck, RotateCcw, ChevronRight } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/terms")({
  head: () => ({ meta: [{ title: "Terms & Policies — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <TermsPage />
    </RequireRole>
  ),
});

const POLICIES = [
  {
    id: "terms",
    title: "Terms & Conditions of Service",
    icon: Scale,
    summary: "Governs marketplace purchasing, seller agreements, and buyer protection.",
    content: `1. Marketplace Structure: FrashionCart S.A. (Pty) Ltd provides an artisanal fashion marketplace facilitating transactions between independent South African designers and discerning shoppers.
2. Order Acceptance: Upon order placement and successful payment authorization, the seller is notified to prepare and dispatch the piece.
3. Pricing & Currency: All prices displayed on FrashionCart are quoted in South African Rand (ZAR) and are inclusive of standard 15% Value Added Tax (VAT).
4. Buyer Protection: FrashionCart escrow holds seller payout disbursements until successful delivery confirmation by partner couriers.`,
  },
  {
    id: "privacy",
    title: "Privacy Policy & POPIA Notice",
    icon: ShieldCheck,
    summary: "How we collect, protect, and process personal data in accordance with Act No. 4 of 2013.",
    content: `1. Lawful Processing & Purpose: We collect contact details, physical delivery addresses, and transaction records solely to process orders, coordinate seller dispatch, arrange courier delivery, and satisfy statutory tax and accounting duties.
2. Trusted Service Providers: We never sell your personal information. Relevant data is shared strictly with essential operators (PayFast and Yoco for payment authorization; courier partners such as The Courier Guy and RAM for delivery; Google Cloud and Supabase for secure cloud infrastructure).
3. Zero Raw Card Storage: Online payment credentials are tokenized directly through PCI-DSS Level 1 payment gateways. FrashionCart never records nor stores raw credit card PAN or CVV numbers.
4. Your POPIA Rights: You retain the right to access, export your complete JSON data archive, update your personal profile, or request account deletion via Privacy & Security settings (subject to statutory 5-year tax record retention under South African law).`,
  },
  {
    id: "returns",
    title: "Return & Exchange Policy",
    icon: RotateCcw,
    summary: "30-day complimentary door-to-door courier returns and exchange conditions.",
    content: `1. 30-Day Window: Return requests must be initiated within 30 calendar days of documented courier delivery.
2. Condition of Garments: Returned items must be unworn, unwashed, unaltered, and accompanied by all original designer tags, bespoke packaging, and dust bags.
3. Hygiene Exclusions: For sanitary reasons, pierced earrings, intimate apparel, and opened fragrances cannot be returned unless verified to be defective upon delivery.
4. Courier Collection: Door-to-door return collections are complimentary across all 9 provinces of South Africa.`,
  },
  {
    id: "shipping",
    title: "Shipping & Delivery Policy",
    icon: Truck,
    summary: "Nationwide courier delivery timelines, tracking, and partner logistics.",
    content: `1. Logistics Partners: We partner with The Courier Guy and RAM Hand-to-Hand Couriers for tracked nationwide distribution.
2. Delivery Timelines:
   • Major Metro Areas (JHB, PTA, CPT, DBN): 2 to 4 business days.
   • Regional Centres & Outlying Areas: 3 to 5 business days.
3. Signature on Delivery: All luxury consignments require a signature or one-time PIN (OTP) verification upon delivery to ensure security.`,
  },
];

function TermsPage() {
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("terms");
  const selectedPolicy = POLICIES.find((p) => p.id === selectedPolicyId) || POLICIES[0];

  return (
    <AccountLayout title="Terms & Policies">
      <div className="max-w-3xl space-y-8">
        <div>
          <p className="text-sm text-muted-foreground">
            Official legal documentation, consumer protection guarantees, and operating policies for the FrashionCart S.A. marketplace.
          </p>
        </div>

        {/* Policy Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {POLICIES.map((p) => {
            const isSelected = selectedPolicyId === p.id;
            const Icon = p.icon;
            return (
              <button
                type="button"
                key={p.id}
                onClick={() => setSelectedPolicyId(p.id)}
                className={`p-3 text-left border transition-all ${
                  isSelected
                    ? "border-foreground bg-secondary font-medium shadow-sm"
                    : "border-border hover:border-muted-foreground bg-card"
                }`}
              >
                <Icon className={`h-4 w-4 mb-2 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                <div className="text-xs font-medium leading-tight">{p.title.split(" ")[0]} Policy</div>
              </button>
            );
          })}
        </div>

        {/* Policy Detail Viewer */}
        <div className="border border-border p-6 sm:p-8 bg-card space-y-6">
          <div className="border-b border-border pb-4">
            <div className="eyebrow mb-1 text-primary">FrashionCart S.A. Official Policy</div>
            <h3 className="font-display text-2xl">{selectedPolicy.title}</h3>
            <p className="text-xs text-muted-foreground mt-1">{selectedPolicy.summary}</p>
          </div>

          <div className="prose prose-sm max-w-none text-xs leading-relaxed text-muted-foreground space-y-4 whitespace-pre-line font-sans">
            {selectedPolicy.content}
          </div>

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between text-[11px] text-muted-foreground">
            <span>Last Updated: October 2026 · Republic of South Africa</span>
            <span className="font-medium text-foreground">Reg No: 2026/019283/07</span>
          </div>
        </div>
      </div>
    </AccountLayout>
  );
}
