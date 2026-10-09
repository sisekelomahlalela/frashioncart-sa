import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { Wallet, ArrowDownLeft, Sparkles, CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { useState } from "react";
import { formatZAR } from "@/lib/mock-data";

export const Route = createFileRoute("/account/credits")({
  head: () => ({ meta: [{ title: "Credits & Refunds — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <CreditsPage />
    </RequireRole>
  ),
});

type CreditTransaction = {
  id: string;
  type: "refund" | "store_credit" | "bonus" | "redemption";
  title: string;
  reference: string;
  amount: number;
  date: string;
  status: "available" | "pending" | "used";
};

const SEED_TRANSACTIONS: CreditTransaction[] = [
  {
    id: "tx_1",
    type: "bonus",
    title: "Welcome Collector Store Credit",
    reference: "PROMO-WELCOME",
    amount: 150,
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    status: "available",
  },
];

function CreditsPage() {
  const [transactions] = useState<CreditTransaction[]>(SEED_TRANSACTIONS);
  const availableBalance = transactions
    .filter((t) => t.status === "available")
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <AccountLayout title="Credits & Refunds">
      <div className="max-w-3xl space-y-10">
        <div>
          <p className="text-sm text-muted-foreground">
            View your available FrashionCart store credit balance, promotional credits, and processed return refunds.
          </p>
        </div>

        {/* Balance Card */}
        <div className="border border-border p-6 bg-card flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-emerald-50 dark:bg-emerald-950 grid place-items-center text-emerald-600">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <div className="eyebrow">Available Store Credit</div>
              <div className="font-display text-3xl mt-0.5">{formatZAR(availableBalance)}</div>
            </div>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest bg-foreground text-background px-5 py-3 hover:opacity-90 font-medium"
          >
            Shop with Credit
          </Link>
        </div>

        {/* Transaction History */}
        <section className="space-y-4">
          <div className="eyebrow border-b border-border pb-2">Credit & Refund Ledger</div>

          {transactions.length === 0 ? (
            <div className="border border-dashed border-border px-6 py-14 text-center">
              <RotateCcw className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">No credit transactions or refund records.</p>
            </div>
          ) : (
            <div className="border border-border divide-y divide-border bg-card">
              {transactions.map((tx) => (
                <div key={tx.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-secondary">
                      <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div>
                      <div className="font-medium text-sm text-foreground">{tx.title}</div>
                      <div className="text-muted-foreground mt-0.5 font-mono">
                        Ref: {tx.reference} · {new Date(tx.date).toLocaleDateString("en-ZA")}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-sm font-medium text-emerald-600">
                      +{formatZAR(tx.amount)}
                    </div>
                    <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Information Box */}
        <div className="border border-border p-5 bg-muted/10 text-xs text-muted-foreground space-y-2">
          <div className="font-medium text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> How Store Credit Works
          </div>
          <p className="leading-relaxed">
            Store credit is automatically detected and applied at checkout. When returning items, opting for Store Credit delivers instant balance crediting upon courier collection, along with a 5% bonus credit boost.
          </p>
        </div>
      </div>
    </AccountLayout>
  );
}
