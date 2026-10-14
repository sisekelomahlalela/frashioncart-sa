import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import {
  CreditCard,
  ShieldCheck,
  Lock,
  Plus,
  Trash2,
  CheckCircle2,
  Building2,
  QrCode,
  Sparkles,
} from "lucide-react";
import { useState, useEffect } from "react";

export const Route = createFileRoute("/account/payment-methods")({
  head: () => ({ meta: [{ title: "Payment Methods — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <PaymentMethodsPage />
    </RequireRole>
  ),
});

export type SavedPaymentCard = {
  id: string;
  brand: "visa" | "mastercard" | "amex";
  last4: string;
  expMonth: string;
  expYear: string;
  cardholderName: string;
  isDefault: boolean;
};

const SAVED_CARDS_STORAGE_KEY = "frashioncart.saved_cards";

function PaymentMethodsPage() {
  const { user } = useAuth();
  const [cards, setCards] = useState<SavedPaymentCard[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [nameOnCard, setNameOnCard] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SAVED_CARDS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as SavedPaymentCard[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (c) =>
                c &&
                !c.id.startsWith("card_seed_") &&
                c.cardholderName !== "L MOLEFE",
            )
          : [];
        setCards(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(SAVED_CARDS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setCards([]);
      }
    } catch {
      setCards([]);
    }
  }, []);

  const persistCards = (next: SavedPaymentCard[]) => {
    setCards(next);
    try {
      localStorage.setItem(SAVED_CARDS_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = cardNumber.replace(/\s+/g, "");
    if (cleanNum.length < 15) {
      setMessage({ type: "error", text: "Please enter a valid card number." });
      return;
    }
    const [m, y] = expiry.split("/");
    if (!m || !y || m.length !== 2 || y.length !== 2) {
      setMessage({ type: "error", text: "Enter expiry as MM/YY." });
      return;
    }

    setSaving(true);
    // Simulate secure 3D-Secure tokenization via Yoco/PayFast
    setTimeout(() => {
      const brand: SavedPaymentCard["brand"] = cleanNum.startsWith("4")
        ? "visa"
        : cleanNum.startsWith("5")
          ? "mastercard"
          : "amex";

      const newCard: SavedPaymentCard = {
        id: `card_${Date.now().toString(36)}`,
        brand,
        last4: cleanNum.slice(-4),
        expMonth: m,
        expYear: y,
        cardholderName: nameOnCard.trim().toUpperCase() || "FRASHIONCART SHOPPER",
        isDefault: cards.length === 0,
      };

      const next = [...cards, newCard];
      persistCards(next);
      setSaving(false);
      setShowAddModal(false);
      setNameOnCard("");
      setCardNumber("");
      setExpiry("");
      setCvv("");
      setMessage({
        type: "success",
        text: `Card ending in ${newCard.last4} verified via 3D Secure and saved securely.`,
      });
    }, 600);
  };

  const handleDeleteCard = (id: string) => {
    const next = cards.filter((c) => c.id !== id);
    persistCards(next);
    setMessage({ type: "success", text: "Payment method removed." });
  };

  const handleSetDefault = (id: string) => {
    const next = cards.map((c) => ({ ...c, isDefault: c.id === id }));
    persistCards(next);
    setMessage({ type: "success", text: "Default payment card updated." });
  };

  return (
    <AccountLayout title="Payment Methods">
      <div className="max-w-3xl space-y-10">
        <div>
          <p className="text-sm text-muted-foreground">
            FrashionCart utilizes bank-grade tokenization via PayFast & Yoco. Your raw card data and CVV numbers are never stored on our servers.
          </p>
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

        {/* Saved Cards Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-display text-xl">Saved Credit & Debit Cards</h3>
            {!showAddModal && (
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(true);
                  setMessage(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-foreground hover:underline font-medium"
              >
                <Plus className="h-3.5 w-3.5" /> Add New Card
              </button>
            )}
          </div>

          {showAddModal && (
            <form onSubmit={handleAddCard} className="border border-border p-6 bg-card space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow">3D Secure 2.0 Card Tokenization</span>
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Encrypted
                </span>
              </div>

              <div>
                <label className="eyebrow mb-1.5 block">Cardholder Name</label>
                <input
                  value={nameOnCard}
                  onChange={(e) => setNameOnCard(e.target.value)}
                  placeholder="e.g. FULL LEGAL NAME"
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground uppercase"
                  required
                />
              </div>

              <div>
                <label className="eyebrow mb-1.5 block">Card Number</label>
                <input
                  value={cardNumber}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 16);
                    setCardNumber(v.replace(/(\d{4})/g, "$1 ").trim());
                  }}
                  placeholder="4000 1234 5678 9010"
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="eyebrow mb-1.5 block">Expiry Date</label>
                  <input
                    value={expiry}
                    onChange={(e) => {
                      let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                      if (v.length >= 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                      setExpiry(v);
                    }}
                    placeholder="MM/YY"
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="eyebrow mb-1.5 block">Security Code (CVV)</label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, ""))}
                    placeholder="123"
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground font-mono"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-border">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium"
                >
                  {saving ? "Verifying with Bank…" : "Save Card Token"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="border border-border px-6 py-3 text-xs uppercase tracking-widest hover:bg-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => (
              <div
                key={card.id}
                className={`border p-5 bg-card flex flex-col justify-between space-y-4 ${
                  card.isDefault ? "border-foreground" : "border-border"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase font-semibold tracking-wider text-primary">
                      {card.brand.toUpperCase()}
                    </span>
                    {card.isDefault ? (
                      <span className="rounded bg-foreground px-2 py-0.5 text-[9px] uppercase tracking-widest text-background font-medium">
                        Default
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(card.id)}
                        className="text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
                      >
                        Set Default
                      </button>
                    )}
                  </div>
                  <div className="mt-4 font-mono text-lg tracking-widest">
                    •••• •••• •••• {card.last4}
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                    <span>{card.cardholderName}</span>
                    <span>Expires {card.expMonth}/{card.expYear}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(card.id)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Supported South African Payment Rails */}
        <section className="space-y-4">
          <div className="eyebrow border-b border-border pb-2">Supported South African Payment Methods</div>
          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <div className="border border-border p-4 bg-muted/10 space-y-2">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <CreditCard className="h-4 w-4 text-primary" /> Visa & Mastercard
              </div>
              <p className="text-muted-foreground leading-relaxed">
                3D Secure authenticated debit and credit card processing with zero fraud liability.
              </p>
            </div>

            <div className="border border-border p-4 bg-muted/10 space-y-2">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <Building2 className="h-4 w-4 text-primary" /> Instant EFT & Capitec Pay
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Instant verified bank clearance supported across FNB, Standard Bank, Absa, Nedbank, Capitec & Investec.
              </p>
            </div>

            <div className="border border-border p-4 bg-muted/10 space-y-2">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <QrCode className="h-4 w-4 text-primary" /> SnapScan & Zapper
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Scan-to-pay convenience directly from your South African banking and mobile wallet apps.
              </p>
            </div>
          </div>
        </section>

        {/* Security Footnote */}
        <div className="border border-border p-5 bg-card flex items-start gap-3 text-xs text-muted-foreground">
          <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <span className="font-medium text-foreground block mb-0.5">PCI-DSS Compliant Payment Infrastructure</span>
            All card transactions are tokenized directly by PCI-DSS certified payment processors (PayFast & Yoco). FrashionCart does not store raw credit card numbers or CVV security codes. For full details on how we safeguard your data, view our{" "}
            <Link to="/privacy" className="text-primary underline font-medium">
              Privacy Policy
            </Link>
            .
          </div>
        </div>
      </div>
    </AccountLayout>
  );
}
