import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useOrders } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { formatZAR } from "@/lib/mock-data";
import { RotateCcw, Package, Clock, CheckCircle2, AlertCircle, Truck, Plus, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { fetchRemoteReturns, insertRemoteReturn } from "@/lib/supabase/service";

export const Route = createFileRoute("/account/returns")({
  head: () => ({ meta: [{ title: "Returns & Exchanges — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <ReturnsPage />
    </RequireRole>
  ),
});

export type ReturnRequest = {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  itemId?: string;
  productId: string;
  productName: string;
  productImage: string;
  brandName: string;
  size?: string;
  color?: string;
  quantity: number;
  reason: string;
  notes?: string;
  customerNotes?: string;
  status: "requested" | "approved" | "collection_scheduled" | "in_transit" | "received" | "refunded" | "declined" | "rejected";
  refundAmount: number;
  requestedAt: string;
  courier?: string;
  waybillNumber?: string;
};

const RETURNS_STORAGE_KEY = "frashioncart.returns";

function ReturnsPage() {
  const { user, getAuthHeaders } = useAuth();
  const { orders } = useOrders();
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>("");
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [returnReason, setReturnReason] = useState("Wrong size");
  const [returnNotes, setReturnNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const loadReturns = () => {
      try {
        const stored = localStorage.getItem(RETURNS_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as ReturnRequest[];
          const cleaned = Array.isArray(parsed)
            ? parsed.filter(
                (r) =>
                  r &&
                  !r.id.startsWith("ret_seed_") &&
                  r.customerId !== "cust_seed_3" &&
                  r.brandName !== "Fynn & Sons",
              )
            : [];
          setReturns(cleaned);
          if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
            localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(cleaned));
          }
        } else {
          setReturns([]);
        }
      } catch {
        setReturns([]);
      }
    };

    loadReturns();

    // Sync authoritative return requests from backend API & Supabase
    if (user?.id) {
      void fetch("/api/returns", { headers: { Accept: "application/json", ...getAuthHeaders() } })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            returns?: ReturnRequest[];
          };
          if (data.ok && Array.isArray(data.returns)) {
            setReturns(data.returns);
            try {
              localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(data.returns));
            } catch {}
          }
        })
        .catch(() => undefined);
    }

    // Connect to Supabase when configured
    void fetchRemoteReturns().then((remote) => {
      if (remote && remote.length > 0) {
        setReturns((prev) => {
          const map = new Map<string, ReturnRequest>();
          for (const r of remote) map.set(r.id, r);
          for (const r of prev) if (!map.has(r.id)) map.set(r.id, r);
          const merged = Array.from(map.values());
          try {
            localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    const handleUpdate = () => {
      loadReturns();
    };
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("frashioncart.return-updated", handleUpdate);
    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("frashioncart.return-updated", handleUpdate);
    };
  }, [getAuthHeaders, user?.id]);

  const persistReturns = (next: ReturnRequest[]) => {
    setReturns(next);
    try {
      localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error(e);
    }
  };

  // Find user's orders and delivered/eligible items for return
  const customerOrders = user ? orders.filter((o) => o.customerId === user.id) : [];
  const userReturns = user
    ? returns.filter((r) => r.customerId === user.id)
    : [];

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);
  const selectedItem = selectedOrder?.items.find((i) => i.id === selectedItemId);

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedOrder || !selectedItem) {
      setMessage({ type: "error", text: "Please select an order and item to return." });
      return;
    }

    setSaving(true);
    let serverRet: Partial<ReturnRequest> | undefined;
    try {
      const resp = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          orderId: selectedOrder.id,
          itemId: selectedItem.id,
          reason: returnReason,
          notes: returnNotes.trim() || undefined,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { returnRequest?: Partial<ReturnRequest> };
        serverRet = data.returnRequest;
      } else if (resp.status >= 400) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        setSaving(false);
        setMessage({ type: "error", text: errData.error || "Could not submit return request." });
        return;
      }
    } catch {
      // Offline fallback continues cleanly below
    }

    const newReturn: ReturnRequest = {
      id: serverRet?.id || `ret_${Date.now().toString(36)}`,
      returnNumber:
        serverRet?.returnNumber ||
        `RET-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      orderId: selectedOrder.id,
      orderNumber: selectedOrder.orderNumber,
      customerId: user.id,
      customerName: user.fullName || `${user.firstName} ${user.lastName}`.trim() || user.email,
      customerEmail: user.email,
      itemId: selectedItem.id,
      productId: selectedItem.productId,
      productName: selectedItem.productName,
      productImage: selectedItem.productImage,
      brandName: selectedItem.brandName,
      size: selectedItem.size,
      color: selectedItem.color,
      quantity: selectedItem.quantity,
      reason: returnReason,
      notes: returnNotes.trim() || undefined,
      customerNotes: returnNotes.trim() || undefined,
      status: "requested",
      refundAmount: serverRet?.refundAmount ?? selectedItem.lineTotal,
      requestedAt: serverRet?.requestedAt || new Date().toISOString(),
      courier: "Courier Guy Return Service",
    };

    const next = [newReturn, ...returns];
    persistReturns(next);
    void insertRemoteReturn(newReturn);
    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("frashioncart.return-submitted"));
      window.dispatchEvent(new Event("frashioncart.governance-updated"));
    } catch {}
    setSaving(false);
    setShowCreateModal(false);
    setSelectedOrderId("");
    setSelectedItemId("");
    setReturnNotes("");
    setMessage({
      type: "success",
      text: `Return request ${newReturn.returnNumber} submitted successfully. Our concierge team will review and book courier collection.`,
    });
  };

  return (
    <AccountLayout title="Returns & Exchanges">
      <div className="max-w-3xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">
              FrashionCart offers complimentary 30-day door-to-door return collections across South Africa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCreateModal(true);
              setMessage(null);
            }}
            className="inline-flex items-center gap-2 bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium"
          >
            <Plus className="h-4 w-4" /> Request a Return
          </button>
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

        {/* Modal / Create Return Drawer */}
        {showCreateModal && (
          <div className="border border-border p-6 bg-card space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-xl">Initiate Return or Size Exchange</h3>
              <span className="eyebrow text-muted-foreground">30-Day Policy</span>
            </div>

            <form onSubmit={handleCreateReturn} className="space-y-5">
              <div>
                <label className="eyebrow mb-2 block">1. Select Order</label>
                {customerOrders.length === 0 ? (
                  <div className="p-4 border border-dashed border-border text-xs text-muted-foreground">
                    No eligible orders found on your account. Completed purchases will appear here.
                  </div>
                ) : (
                  <select
                    value={selectedOrderId}
                    onChange={(e) => {
                      setSelectedOrderId(e.target.value);
                      setSelectedItemId("");
                    }}
                    required
                    className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
                  >
                    <option value="">-- Choose an order --</option>
                    {customerOrders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.orderNumber} · {new Date(ord.placedAt).toLocaleDateString("en-ZA")} · {formatZAR(ord.totalAmount)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedOrder && (
                <div>
                  <label className="eyebrow mb-2 block">2. Select Item to Return</label>
                  <div className="space-y-2">
                    {selectedOrder.items.map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-center gap-4 border p-3 cursor-pointer transition-colors ${
                          selectedItemId === item.id ? "border-foreground bg-secondary" : "border-border hover:border-muted-foreground"
                        }`}
                      >
                        <input
                          type="radio"
                          name="returnItem"
                          value={item.id}
                          checked={selectedItemId === item.id}
                          onChange={() => setSelectedItemId(item.id)}
                          className="h-4 w-4 accent-foreground"
                        />
                        <img src={item.productImage} alt={item.productName} className="h-12 w-10 object-cover bg-muted shrink-0" />
                        <div className="flex-1 text-xs">
                          <div className="font-medium text-sm">{item.productName}</div>
                          <div className="text-muted-foreground">{item.brandName} · {item.size || "One Size"} · Qty: {item.quantity}</div>
                        </div>
                        <div className="text-sm font-medium font-mono">{formatZAR(item.lineTotal)}</div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="eyebrow mb-2 block">3. Reason for Return</label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
                  >
                    <option value="Wrong size (Too small)">Wrong size (Too small)</option>
                    <option value="Wrong size (Too large)">Wrong size (Too large)</option>
                    <option value="Fabric / Quality not as expected">Fabric / Quality not as expected</option>
                    <option value="Item damaged or defective">Item damaged or defective</option>
                    <option value="Received incorrect item">Received incorrect item</option>
                    <option value="Changed mind">Changed mind</option>
                  </select>
                </div>
                <div>
                  <label className="eyebrow mb-2 block">Refund Preference</label>
                  <select className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground">
                    <option value="original">Original Payment Method (Card/EFT)</option>
                    <option value="credit">Store Credit (Instant + 5% Bonus)</option>
                    <option value="exchange">Exchange for Different Size</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="eyebrow mb-2 block">Additional Notes / Measurements (Optional)</label>
                <textarea
                  rows={3}
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  placeholder="Provide any additional context or desired replacement size..."
                  className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
                />
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-border">
                <button
                  type="submit"
                  disabled={saving || !selectedOrderId || !selectedItemId}
                  className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 disabled:opacity-50 font-medium"
                >
                  {saving ? "Submitting…" : "Confirm Return Request"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="border border-border px-6 py-3 text-xs uppercase tracking-widest hover:bg-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* List of Returns */}
        {userReturns.length === 0 ? (
          <div className="border border-dashed border-border px-6 py-20 text-center">
            <RotateCcw className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-4 font-display text-3xl">No return requests</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Purchases eligible for our 30-day exchange and refund guarantee will be tracked here.
            </p>
            <Link
              to="/account/orders"
              className="mt-6 inline-block bg-foreground text-background px-6 py-3 text-xs uppercase tracking-widest"
            >
              View Orders
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="eyebrow mb-2">Active & Completed Returns ({userReturns.length})</div>
            {userReturns.map((ret) => (
              <div key={ret.id} className="border border-border bg-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-medium">{ret.returnNumber}</span>
                      <ReturnStatusBadge status={ret.status} />
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Originating Order: <strong className="font-mono">{ret.orderNumber}</strong> · Requested on {new Date(ret.requestedAt).toLocaleDateString("en-ZA")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Refund Value</div>
                    <div className="text-sm font-medium font-mono">{formatZAR(ret.refundAmount)}</div>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <img src={ret.productImage} alt={ret.productName} className="h-20 w-16 object-cover bg-muted shrink-0" />
                  <div className="flex-1 min-w-0 text-xs space-y-1">
                    <div className="eyebrow">{ret.brandName}</div>
                    <div className="font-medium text-sm">{ret.productName}</div>
                    <div className="text-muted-foreground">
                      {ret.size ? `Size: ${ret.size}` : "One Size"} {ret.color ? `· ${ret.color}` : ""} · Qty: {ret.quantity}
                    </div>
                    <div className="pt-2 text-foreground font-medium">
                      Reason: <span className="font-normal text-muted-foreground">{ret.reason}</span>
                    </div>
                    {ret.notes && (
                      <p className="text-muted-foreground italic mt-1 bg-muted/30 p-2 rounded-sm">
                        "{ret.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Logistics & Tracking */}
                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs bg-muted/20 p-3 rounded-sm">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-muted-foreground" />
                    <span>Courier Collection: <strong>{ret.courier || "The Courier Guy (FrashionCart Return)"}</strong></span>
                  </div>
                  {ret.waybillNumber && (
                    <div className="font-mono text-muted-foreground">
                      Waybill: <strong>{ret.waybillNumber}</strong>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Return Policy Footnote */}
        <div className="border border-border p-5 text-xs text-muted-foreground space-y-2 bg-muted/10">
          <div className="font-medium text-foreground flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-primary" /> FrashionCart Return Conditions
          </div>
          <p className="leading-relaxed">
            Items must be returned unworn, unwashed, with all original designer tags attached and in original packaging within 30 days of delivery. Swimwear and pierced jewelry are excluded from returns for hygiene reasons unless defective.
          </p>
        </div>
      </div>
    </AccountLayout>
  );
}

function ReturnStatusBadge({ status }: { status: ReturnRequest["status"] }) {
  let colorClass = "bg-secondary text-foreground";
  if (status === "refunded")
    colorClass = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  if (status === "approved" || status === "collection_scheduled")
    colorClass = "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
  if (status === "requested" || status === "in_transit")
    colorClass = "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  if (status === "declined" || status === "rejected")
    colorClass = "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300";

  return (
    <span className={`px-2.5 py-0.5 text-[10px] uppercase tracking-widest font-medium rounded-sm ${colorClass}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
