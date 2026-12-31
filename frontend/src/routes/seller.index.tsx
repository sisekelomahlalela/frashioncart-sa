import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  formatZAR,
  CATEGORIES,
  GENDERS,
  categoriesForProduct,
  sizePresetFor,
  type Product,
  type Gender,
  type ProductColor,
} from "@/lib/mock-data";
import { useAuth } from "@/lib/auth-store";
import { useProducts } from "@/lib/products-store";
import { useOrders, type OrderStatus } from "@/lib/orders-store";
import { useAdmin } from "@/lib/admin-store";
import { useMessaging } from "@/lib/messaging-store";
import { productSchema, toFieldErrors, type FieldErrors } from "@shared/validation";
import { RequireRole } from "@/components/require-role";
import {
  LayoutGrid,
  Package,
  ShoppingBag,
  TrendingUp,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Copy,
  Truck,
  CheckCircle2,
  AlertCircle,
  X,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { ImageUploadField } from "@/components/image-upload-field";
import { StoriesTab } from "@/components/seller/stories-tab";

export const Route = createFileRoute("/seller/")({
  head: () => ({ meta: [{ title: "Seller dashboard — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller"]}>
      <SellerDashboardAccess />
    </RequireRole>
  ),
});

function SellerDashboardAccess() {
  const { user, refreshUser } = useAuth();
  useEffect(() => {
    void refreshUser();
  }, []);
  if (user && user.role === "seller" && user.sellerStatus === "approved") {
    return <SellerDashboard />;
  }
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 text-center text-foreground">
      <div className="max-w-md">
        <Wordmark />
        <p className="eyebrow mb-3 mt-10 text-primary">Seller access</p>
        <h1 className="font-display text-4xl">Your store is not active.</h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Seller dashboard access is available after your application is approved by administrators.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/seller/application"
            className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background"
          >
            View application status
          </Link>
          <Link
            to="/seller/onboarding"
            className="inline-flex min-h-12 items-center gap-2 border border-border px-5 text-sm text-foreground hover:bg-secondary"
          >
            Complete Onboarding
          </Link>
        </div>
      </div>
    </main>
  );
}

type Tab = "overview" | "products" | "orders" | "messages" | "stories" | "earnings" | "settings";

const PRESET_COLORS: ProductColor[] = [
  { name: "Black", hex: "#1a1614" },
  { name: "Cream", hex: "#f2ead6" },
  { name: "Bone", hex: "#e6dfd0" },
  { name: "Caramel", hex: "#b98a5a" },
  { name: "Gold", hex: "#c9a15a" },
  { name: "Olive", hex: "#5b6b3a" },
  { name: "Navy", hex: "#1c2b45" },
  { name: "Rust", hex: "#a24a2a" },
];

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function SellerDashboard() {
  const { user, logout, updateProfile, deleteSellerStorefront } = useAuth();
  const { byBrandOwner, addProduct, updateProduct, removeProduct, removeProductsByBrand } = useProducts();
  const {
    getOrdersBySeller,
    getSellerMetrics,
    updateOrderItemStatus,
    cancelOrder,
    markCodPaymentCollected,
  } = useOrders();
  const admin = useAdmin();
  const { myThreads, sendDirectMessage, markThreadRead, unreadDirectCount } = useMessaging();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const [showProductForm, setShowProductForm] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");

  // Tracking modal state
  const [trackingModal, setTrackingModal] = useState<{
    open: boolean;
    orderId: string;
    itemId: string;
    status: OrderStatus;
    carrier: string;
    trackingNumber: string;
  }>({
    open: false,
    orderId: "",
    itemId: "",
    status: "shipped",
    carrier: "Courier Guy",
    trackingNumber: "",
  });

  if (!user) return null;

  const products = byBrandOwner(user.id, user.brandName ?? undefined);
  const sellerOrders = getOrdersBySeller(user.id, user.brandName);
  const metrics = getSellerMetrics(user.id, user.brandName);
  const sellerPayoutsList = admin.sellerPayouts.filter(
    (p) =>
      p.sellerId === user.id ||
      (user.brandName && p.brandName.toLowerCase() === user.brandName.toLowerCase()),
  );
  const settledTotal = sellerPayoutsList
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + p.amount, 0);
  const eligibleBalance = Math.max(0, metrics.netEarnings - settledTotal);
  const verified = user.sellerStatus === "approved";
  const statusLabel = user.sellerStatus?.replace("_", " ") ?? "pending";

  const handleUpdateStatus = (orderId: string, itemId: string, newStatus: OrderStatus) => {
    if (newStatus === "shipped") {
      setTrackingModal({
        open: true,
        orderId,
        itemId,
        status: "shipped",
        carrier: "Courier Guy",
        trackingNumber: `CG-ZA-${Math.floor(1000000 + Math.random() * 9000000)}`,
      });
    } else {
      void updateOrderItemStatus(orderId, itemId, newStatus);
    }
  };

  const handleConfirmTracking = (e: React.FormEvent) => {
    e.preventDefault();
    void updateOrderItemStatus(trackingModal.orderId, trackingModal.itemId, trackingModal.status, {
      carrier: trackingModal.carrier,
      trackingNumber: trackingModal.trackingNumber,
    });
    setTrackingModal({ ...trackingModal, open: false });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="grid md:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-border p-6 md:block md:min-h-screen">
          <Link to="/" className="block mb-8">
            <Wordmark size="sm" />
          </Link>
          <div className="mb-6">
            <div className="eyebrow mb-2">Brand</div>
            <div className="font-medium">{user.brandName}</div>
            <div className="text-xs text-muted-foreground">
              {user.brandLocation || "South Africa"}
            </div>
          </div>
          <nav className="space-y-1 text-sm">
            {(
              [
                ["overview", LayoutGrid, "Overview"],
                ["products", Package, "Products"],
                ["orders", ShoppingBag, "Orders"],
                ["messages", MessageSquare, unreadDirectCount > 0 ? `Messages (${unreadDirectCount})` : "Messages"],
                ["stories", BookOpen, "Brand Stories"],
                ["earnings", TrendingUp, "Earnings"],
                ["settings", Settings, "Settings"],
              ] as const
            ).map(([key, Icon, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left ${tab === key ? "bg-foreground text-background" : "hover:bg-secondary"}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </nav>
          <button
            onClick={() => {
              logout();
              navigate({ to: "/" });
            }}
            className="mt-10 flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </aside>

        <main className="min-w-0 px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:p-12">
          {tab === "overview" && (
            <>
              <div className="eyebrow mb-3">Dashboard</div>
              <h1 className="font-display text-5xl mb-10">Welcome back, {user.brandName}.</h1>
              <div className="mb-10 border border-border p-6 bg-card">
                <div className="eyebrow mb-2">Brand verification</div>
                <div className="font-display text-2xl capitalize">Status: {statusLabel}</div>
                {user.sellerStatus !== "approved" && (
                  <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                    Your application has been received. FrashionCart will review your information
                    before your store becomes fully active. Product listings unlock after approval.
                  </p>
                )}
                {user.brandId && (
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <span className="text-xs uppercase tracking-widest text-muted-foreground">
                      FrashionCart Brand ID
                    </span>
                    <code className="text-sm bg-muted px-2 py-0.5 border border-border">
                      {user.brandId}
                    </code>
                    <button
                      type="button"
                      aria-label="Copy Brand ID"
                      title="Copy Brand ID"
                      onClick={() => {
                        void navigator.clipboard.writeText(user.brandId!);
                        setCopied(true);
                      }}
                      className="inline-flex items-center gap-2 border border-border px-3 py-2 text-xs hover:bg-secondary"
                    >
                      <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy ID"}
                    </button>
                  </div>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-4 mb-12">
                <StatCard
                  l="Products listed"
                  v={String(products.length)}
                  s="Active on marketplace"
                />
                <StatCard
                  l="Gross Sales"
                  v={formatZAR(metrics.grossSales)}
                  s="Total customer orders"
                />
                <StatCard
                  l="Net Earnings"
                  v={formatZAR(metrics.netEarnings)}
                  s="After 10% platform fee"
                  highlight
                />
                <StatCard
                  l="Total Orders"
                  v={String(metrics.totalOrders)}
                  s={`${metrics.pendingCount} pending fulfillment`}
                />
              </div>
              <div className="grid gap-6 md:grid-cols-3">
                <div className="md:col-span-2 border border-border p-6 bg-card">
                  <div className="eyebrow mb-4">Seller Onboarding</div>
                  <ol className="space-y-3 text-sm">
                    <li className="flex items-start gap-3">
                      <span className="font-display text-lg font-medium">01</span> Add your pieces
                      with sizes, colours, stock, and high-res imagery.
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-display text-lg font-medium">02</span> Maintain accurate
                      bank payout information in Settings.
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-display text-lg font-medium">03</span> Fulfill incoming
                      customer orders promptly and add courier tracking numbers.
                    </li>
                  </ol>
                  <button
                    disabled={!verified}
                    onClick={() => {
                      setShowProductForm(true);
                      setTab("products");
                    }}
                    className="mt-6 inline-flex items-center gap-2 bg-foreground px-5 py-3 text-[11px] uppercase tracking-widest text-background disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add a product
                  </button>
                </div>
                <div className="border border-border p-6 bg-card">
                  <div className="eyebrow mb-4">Next Payout</div>
                  <div className="font-display text-4xl">{formatZAR(metrics.netEarnings)}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Estimated payout · Weekly Cycle
                  </div>
                  <div className="mt-6 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Gross Sales</span>
                      <span>{formatZAR(metrics.grossSales)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Platform fee (10%)</span>
                      <span>−{formatZAR(metrics.platformCommission)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 font-medium">
                      <span>Net Payable</span>
                      <span>{formatZAR(metrics.netEarnings)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "products" && (
            <ProductsTab
              brandName={user.brandName!}
              products={products}
              showForm={showProductForm ?? products.length === 0}
              onShowFormChange={setShowProductForm}
              onAdd={(p) =>
                addProduct({
                  ...p,
                  brand: user.brandName!,
                  brandSlug: slugify(user.brandName!),
                  ownerId: user.id,
                })
              }
              canManage={verified}
              onUpdate={updateProduct}
              onRemove={removeProduct}
            />
          )}

          {tab === "orders" && (
            <>
              <div className="eyebrow mb-3">Order Management</div>
              <h1 className="font-display text-4xl mb-10">Fulfillment</h1>

              {sellerOrders.length === 0 ? (
                <div className="border border-dashed border-border py-20 text-center">
                  <ShoppingBag className="h-7 w-7 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No orders for {user.brandName} yet. When customers purchase your pieces, their
                    orders will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {sellerOrders.map((order) => {
                    // Filter items belonging to this seller
                    const brandItems = order.items.filter(
                      (item) =>
                        item.sellerId === user.id ||
                        item.brandName.toLowerCase() === (user.brandName || "").toLowerCase(),
                    );
                    if (!brandItems.length) return null;

                    return (
                      <div key={order.id} className="border border-border bg-card p-6 space-y-4">
                        <div className="flex flex-wrap justify-between items-center border-b border-border pb-4 gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-mono text-sm font-medium">
                                {order.orderNumber}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold rounded-xs ${
                                  order.paymentMethod === "cod"
                                    ? order.paymentStatus === "paid"
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                    : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                }`}
                              >
                                {order.paymentMethod === "cod"
                                  ? order.paymentStatus === "paid"
                                    ? "COD · Cash Collected ✓"
                                    : "COD · Awaiting Collection"
                                  : `${order.paymentMethod.toUpperCase()} · Paid`}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                Placed {new Date(order.placedAt).toLocaleDateString("en-ZA")}
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              Customer:{" "}
                              <strong className="text-foreground">{order.customerName}</strong> (
                              {order.shippingAddress.city}, {order.shippingAddress.province})
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-xs text-muted-foreground">Deliver to:</div>
                            <div className="text-xs font-medium">
                              {order.shippingAddress.street}
                            </div>
                          </div>
                        </div>

                        {/* Order Items Table for this Brand */}
                        <div className="space-y-3">
                          {brandItems.map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-4 border border-border p-4 bg-background"
                            >
                              <div className="flex items-center gap-4 min-w-[240px]">
                                <img
                                  src={item.productImage}
                                  alt={item.productName}
                                  className="h-14 w-12 object-cover bg-muted shrink-0"
                                />
                                <div>
                                  <div className="text-sm font-medium">{item.productName}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {item.size ? `Size: ${item.size}` : "One Size"}{" "}
                                    {item.color ? `· ${item.color}` : ""} · Qty: {item.quantity}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground mt-0.5">
                                    Gross: {formatZAR(item.lineTotal)} | Fee (10%): −
                                    {formatZAR(item.commissionAmount)} |{" "}
                                    <strong>Net: {formatZAR(item.sellerEarning)}</strong>
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                {item.trackingNumber && (
                                  <div className="text-xs text-muted-foreground font-mono">
                                    {item.carrier}: {item.trackingNumber}
                                  </div>
                                )}

                                <div className="flex items-center gap-2">
                                  <span className="text-xs uppercase tracking-widest text-muted-foreground">
                                    Status:
                                  </span>
                                  <select
                                    value={item.status}
                                    disabled={order.status === "cancelled" || order.status === "refunded" || item.status === "cancelled" || item.status === "refunded"}
                                    onChange={(e) => {
                                      const newSt = e.target.value as OrderStatus;
                                      const unpaidOnline = order.paymentMethod !== "cod" && order.paymentStatus !== "paid";
                                      if ((newSt === "shipped" || newSt === "delivered") && unpaidOnline) {
                                        alert("Online payment has not cleared yet. Shipping is enabled after payment confirmation.");
                                        return;
                                      }
                                      if (newSt === "cancelled") {
                                        if (confirm(`Are you sure you want to cancel ${item.productName}? This will reconcile customer payment/refund and adjust earnings.`)) {
                                          handleUpdateStatus(order.id, item.id, "cancelled");
                                        }
                                      } else {
                                        handleUpdateStatus(
                                          order.id,
                                          item.id,
                                          newSt,
                                        );
                                      }
                                    }}
                                    className="border border-border bg-background py-1.5 px-3 text-xs uppercase tracking-wider font-medium outline-none focus:border-foreground disabled:opacity-50"
                                  >
                                    <option value="confirmed" disabled={item.status === "delivered" || item.status === "cancelled"}>Confirmed</option>
                                    <option value="processing" disabled={item.status === "delivered" || item.status === "cancelled"}>Packed / Processing</option>
                                    <option value="shipped" disabled={item.status === "delivered" || item.status === "cancelled" || (order.paymentMethod !== "cod" && order.paymentStatus !== "paid")}>Shipped</option>
                                    <option value="delivered" disabled={item.status === "cancelled" || (order.paymentMethod !== "cod" && order.paymentStatus !== "paid")}>Delivered</option>
                                    <option value="cancelled" disabled={item.status === "delivered"}>Cancelled</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {order.paymentMethod === "cod" && order.paymentStatus === "pending" && (
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border text-xs">
                            <div className="text-muted-foreground">
                              Courier Cash Transit: Collect <strong>{formatZAR(order.totalAmount)}</strong> upon parcel delivery.
                            </div>
                            <button
                              type="button"
                              onClick={() => void markCodPaymentCollected(order.id)}
                              className="inline-flex items-center gap-1.5 border border-primary/40 bg-primary/10 text-primary px-3 py-1.5 text-xs font-medium uppercase tracking-wider hover:bg-primary hover:text-primary-foreground transition-colors"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Cash Collected
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === "messages" && (
            <>
              <div className="eyebrow mb-3">Buyer Communication</div>
              <h1 className="font-display text-4xl mb-10">Customer Messages</h1>
              {myThreads.length === 0 ? (
                <div className="border border-dashed border-border p-12 text-center bg-card">
                  <MessageSquare className="h-7 w-7 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No customer inquiries yet. Shopper questions on your pieces or orders will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-[280px_1fr]">
                  <div className="border border-border bg-card divide-y divide-border">
                    {myThreads.map((th) => {
                      const active = (activeThreadId || myThreads[0]?.id) === th.id;
                      const hasUnread = th.messages.some(
                        (m) => m.senderId !== user.id && !m.readBySeller,
                      );
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => {
                            setActiveThreadId(th.id);
                            markThreadRead(th.id);
                          }}
                          className={`w-full p-4 text-left transition ${
                            active ? "bg-foreground text-background" : "hover:bg-secondary/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium truncate">{th.buyerName}</span>
                            {hasUnread && (
                              <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                            )}
                          </div>
                          <div
                            className={`text-[11px] truncate mt-1 ${
                              active ? "text-background/70" : "text-muted-foreground"
                            }`}
                          >
                            {th.subject}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const current = myThreads.find((t) => t.id === activeThreadId) || myThreads[0];
                    if (!current) return null;
                    return (
                      <div className="border border-border bg-card p-6 flex flex-col justify-between gap-4">
                        <div className="space-y-4">
                          <div className="border-b border-border pb-3">
                            <div className="eyebrow">
                              {current.orderNumber
                                ? `Order #${current.orderNumber}`
                                : current.productTitle || "Product Enquiry"}
                            </div>
                            <h3 className="font-display text-xl mt-1">{current.subject}</h3>
                            <p className="text-xs text-muted-foreground">
                              Buyer: {current.buyerName}
                            </p>
                          </div>
                          <div className="space-y-3 max-h-80 overflow-y-auto">
                            {current.messages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`p-3 border text-xs ${
                                  msg.senderRole === "seller"
                                    ? "bg-primary/5 border-primary/20 ml-6"
                                    : "bg-background border-border mr-6"
                                }`}
                              >
                                <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                                  <span className="font-medium uppercase">{msg.senderName}</span>
                                  <span>{new Date(msg.createdAt).toLocaleString("en-ZA")}</span>
                                </div>
                                <p>{msg.body}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!replyDraft.trim()) return;
                            await sendDirectMessage({
                              threadId: current.id,
                              sellerId: current.sellerId,
                              sellerName: current.sellerName,
                              subject: current.subject,
                              body: replyDraft,
                            });
                            setReplyDraft("");
                            markThreadRead(current.id);
                          }}
                          className="flex gap-2 border-t border-border pt-4"
                        >
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Write your reply to the shopper..."
                            className="flex-1 border border-border bg-transparent px-3 py-2 text-xs outline-none focus:border-foreground"
                          />
                          <button
                            type="submit"
                            className="bg-foreground text-background px-5 py-2 text-[11px] uppercase tracking-widest"
                          >
                            Reply
                          </button>
                        </form>
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          )}

          {tab === "stories" && (
            <StoriesTab
              brandId={user.id}
              brandName={user.brandName ?? "Atelier"}
              brandSlug={user.brandPublicId ?? undefined}
              brandLocation={user.brandLocation ?? undefined}
              designerName={user.fullName ?? undefined}
            />
          )}

          {tab === "earnings" && (
            <>
              <div className="eyebrow mb-3">Payouts & Commission Ledger</div>
              <h1 className="font-display text-4xl mb-10">Earnings & Settlement</h1>

              <div className="grid gap-4 md:grid-cols-4 mb-10">
                <StatCard
                  l="Lifetime Gross Sales"
                  v={formatZAR(metrics.grossSales)}
                  s="From customer purchases"
                />
                <StatCard
                  l="Marketplace Fees"
                  v={`−${formatZAR(metrics.platformCommission)}`}
                  s="10% platform commission"
                />
                <StatCard
                  l="Eligible Payout Balance"
                  v={formatZAR(eligibleBalance)}
                  s={eligibleBalance > 0 ? "Status: Pending Settlement" : "Status: Up to Date"}
                  highlight
                />
                <StatCard
                  l="Settled Bank Transfers"
                  v={formatZAR(settledTotal)}
                  s={
                    sellerPayoutsList.length > 0
                      ? `${sellerPayoutsList.length} payout(s) processed`
                      : "Status: None executed yet"
                  }
                />
              </div>

              <div className="space-y-6">
                <div className="border border-border p-6 bg-card space-y-4">
                  <div className="flex flex-wrap justify-between items-center border-b border-border pb-4 gap-4">
                    <div>
                      <div className="eyebrow">Financial Ledger Status</div>
                      <h3 className="font-display text-2xl">Payout Settlement Register</h3>
                    </div>
                    <div className="inline-flex items-center gap-2 border border-border px-3 py-1.5 text-xs font-mono bg-muted">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      Pending Weekly Settlement Cycle
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    FrashionCart automatically calculates net seller earnings after deducting the
                    standard 10% platform commission. Earnings remain{" "}
                    <strong>Eligible for Payout</strong> once customer orders reach{" "}
                    <em>Delivered</em> status. Settlement files are processed weekly for South
                    African bank accounts.
                  </p>

                  <div className="border border-border">
                    <div className="grid grid-cols-[120px_1fr_100px_100px_140px] gap-4 border-b border-border px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground bg-muted/40">
                      <div>Order / Item</div>
                      <div>Product</div>
                      <div className="text-right">Gross</div>
                      <div className="text-right">Net (90%)</div>
                      <div className="text-right">Payout Status</div>
                    </div>
                    {sellerOrders.flatMap((o) =>
                      o.items.filter(
                        (i) =>
                          i.sellerId === user.id ||
                          i.brandName.toLowerCase() === (user.brandName || "").toLowerCase(),
                      ),
                    ).length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted-foreground">
                        No earnings entries logged in ledger yet.
                      </div>
                    ) : (
                      sellerOrders.flatMap((o) =>
                        o.items
                          .filter(
                            (i) =>
                              i.sellerId === user.id ||
                              i.brandName.toLowerCase() === (user.brandName || "").toLowerCase(),
                          )
                          .map((item) => (
                            <div
                              key={item.id}
                              className="grid grid-cols-[120px_1fr_100px_100px_140px] gap-4 border-b border-border px-4 py-3 last:border-0 text-xs items-center"
                            >
                              <div className="font-mono text-[11px] font-medium">
                                {o.orderNumber}
                              </div>
                              <div className="truncate font-medium">{item.productName}</div>
                              <div className="text-right font-mono">
                                {formatZAR(item.lineTotal)}
                              </div>
                              <div className="text-right font-mono font-medium text-foreground">
                                {formatZAR(item.sellerEarning)}
                              </div>
                              <div className="text-right">
                                <span className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                                  {item.status === "delivered"
                                    ? "Eligible for Payout"
                                    : "Pending Order Delivery"}
                                </span>
                              </div>
                            </div>
                          )),
                      )
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "settings" && (
            <SettingsTab
              initial={{
                brandName: user.brandName ?? "",
                brandTagline: user.brandTagline ?? "",
                brandLocation: user.brandLocation ?? "",
                logoUrl: user.avatarUrl || undefined,
                bankName: user.bankDetails?.bankName || "",
                branchCode: user.bankDetails?.branchCode || "",
                accountNumberMasked: user.bankDetails?.accountNumberMasked || "",
                accountHolderName: user.bankDetails?.accountHolderName || "",
              }}
              onSave={(v) =>
                updateProfile({
                  brandName: v.brandName,
                  brandTagline: v.brandTagline,
                  brandLocation: v.brandLocation,
                  avatarUrl: v.logoUrl || null,
                  bankDetails: {
                    bankName: v.bankName || "",
                    branchCode: v.branchCode || "",
                    accountNumberMasked: v.accountNumberMasked || "",
                    accountHolderName: v.accountHolderName || v.brandName,
                  },
                })
              }
              onDeleteStorefront={async () => {
                const res = await deleteSellerStorefront(user.id);
                if (!res.ok) return;
                removeProductsByBrand(user.brandName ?? "", user.id);
                navigate({ to: "/" });
              }}
            />
          )}
        </main>
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_oklch(0_0_0_/_0.06)] backdrop-blur md:hidden"
        aria-label="Seller dashboard navigation"
      >
        {(
          [
            ["overview", LayoutGrid, "Dashboard"],
            ["products", Package, "Products"],
            ["orders", ShoppingBag, "Orders"],
            ["messages", MessageSquare, "Messages"],
            ["stories", BookOpen, "Stories"],
            ["earnings", TrendingUp, "Earnings"],
            ["settings", Settings, "Settings"],
          ] as const
        ).map(([key, Icon, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-current={tab === key ? "page" : undefined}
            className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors ${
              tab === key ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </nav>

      {/* Tracking modal */}
      {trackingModal.open && (
        <div className="fixed inset-0 z-50 bg-surface-inverse/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-background border border-border w-full max-w-md p-6 relative shadow-xl space-y-4">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <div className="eyebrow">Shipment Tracking</div>
              <button onClick={() => setTrackingModal({ ...trackingModal, open: false })}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmTracking} className="space-y-4">
              <div>
                <label className="eyebrow block mb-1">Courier Carrier</label>
                <select
                  value={trackingModal.carrier}
                  onChange={(e) => setTrackingModal({ ...trackingModal, carrier: e.target.value })}
                  className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                >
                  <option value="Courier Guy">Courier Guy</option>
                  <option value="Aramex ZA">Aramex ZA</option>
                  <option value="RAM Express">RAM Express</option>
                  <option value="FedEx Express ZA">FedEx Express ZA</option>
                  <option value="PostNet">PostNet Courier</option>
                </select>
              </div>

              <div>
                <label className="eyebrow block mb-1">Tracking Waybill Number</label>
                <input
                  type="text"
                  required
                  value={trackingModal.trackingNumber}
                  onChange={(e) =>
                    setTrackingModal({ ...trackingModal, trackingNumber: e.target.value })
                  }
                  className="w-full border-b border-border bg-transparent py-2 text-sm font-mono outline-none focus:border-foreground"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-foreground text-background py-3 text-[11px] uppercase tracking-widest"
              >
                Save Tracking & Mark Shipped
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  l,
  v,
  s,
  highlight,
}: {
  l: string;
  v: string;
  s: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`p-6 border ${highlight ? "bg-foreground text-background border-foreground" : "border-border bg-card"}`}
    >
      <div className={`eyebrow mb-3 ${highlight ? "text-background/60" : ""}`}>{l}</div>
      <div className="font-display text-3xl font-medium">{v}</div>
      <div className={`mt-2 text-xs ${highlight ? "text-background/60" : "text-muted-foreground"}`}>
        {s}
      </div>
    </div>
  );
}

type NewProductInput = {
  name: string;
  price: number;
  category: string;
  categories: string[];
  gender: Gender;
  stock: number;
  sizes: string[];
  colors: ProductColor[];
  discountPct?: number;
  description: string;
  image: string;
};

function ProductsTab({
  brandName,
  products,
  showForm,
  onShowFormChange,
  onAdd,
  onUpdate,
  onRemove,
  canManage,
}: {
  brandName: string;
  products: Product[];
  showForm: boolean;
  onShowFormChange: (show: boolean) => void;
  onAdd: (p: NewProductInput) => void;
  onUpdate: (id: string, patch: Partial<Product>) => void;
  onRemove: (id: string) => Promise<void> | void;
  canManage: boolean;
}) {
  const initialCategory = CATEGORIES[0];
  const [form, setForm] = useState({
    name: "",
    price: "",
    categories: [initialCategory] as string[],
    gender: "Women" as Gender,
    stock: "10",
    description: "",
    image: "",
    discountPct: "",
    sizes: [] as string[],
    colors: [] as ProductColor[],
  });
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#6b705c");
  const [errors, setErrors] = useState<FieldErrors>({});
  const availableSizes = Array.from(new Set(form.categories.flatMap(sizePresetFor)));
  const categoryOptions = Array.from(new Set([...CATEGORIES, ...customCategories]));

  const set =
    <K extends keyof typeof form>(k: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value as (typeof f)[K] }));

  const toggleSize = (s: string) =>
    setForm((f) => ({
      ...f,
      sizes: f.sizes.includes(s) ? f.sizes.filter((x) => x !== s) : [...f.sizes, s],
    }));
  const toggleColor = (c: ProductColor) =>
    setForm((f) => ({
      ...f,
      colors: f.colors.some((x) => x.name === c.name)
        ? f.colors.filter((x) => x.name !== c.name)
        : [...f.colors, c],
    }));

  const addCategory = (category: string) => {
    const name = category.trim();
    if (!name) return;
    setCustomCategories((existing) => (existing.includes(name) ? existing : [...existing, name]));
    setForm((current) => ({
      ...current,
      categories: current.categories.includes(name)
        ? current.categories
        : [...current.categories, name],
      sizes: [],
    }));
    setNewCategory("");
  };

  const removeCategory = (category: string) =>
    setForm((current) => {
      if (current.categories.length <= 1) return current;
      const categories = current.categories.filter((item) => item !== category);
      return { ...current, categories, sizes: [] };
    });

  const addCustomColor = () => {
    const name = customColorName.trim();
    if (!name) return;
    const color = { name, hex: customColorHex };
    setForm((current) => ({
      ...current,
      colors: current.colors.some((item) => item.name.toLowerCase() === name.toLowerCase())
        ? current.colors.map((item) =>
            item.name.toLowerCase() === name.toLowerCase() ? color : item,
          )
        : [...current.colors, color],
    }));
    setCustomColorName("");
    setErrors((current) => {
      const remaining = { ...current };
      delete remaining.colors;
      return remaining;
    });
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrors((er) => ({ ...er, image: "Image must be under 4MB." }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, image: reader.result as string }));
    reader.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      price: form.price,
      category: form.categories[0] ?? "",
      categories: form.categories,
      gender: form.gender,
      stock: form.stock,
      sizes: form.sizes.length ? form.sizes : availableSizes.length === 1 ? availableSizes : [],
      colors: form.colors,
      discountPct: form.discountPct === "" ? undefined : form.discountPct,
      description: form.description,
      image: form.image || undefined,
    };
    const parsed = productSchema.safeParse(payload);
    if (!parsed.success) return setErrors(toFieldErrors(parsed.error));
    setErrors({});
    onAdd({
      name: parsed.data.name,
      price: parsed.data.price,
      category: parsed.data.category,
      categories: parsed.data.categories ?? [parsed.data.category],
      gender: parsed.data.gender,
      stock: parsed.data.stock,
      sizes: parsed.data.sizes,
      colors: parsed.data.colors,
      discountPct: parsed.data.discountPct,
      description: parsed.data.description ?? "",
      image: parsed.data.image ?? "",
    });
    setForm({
      name: "",
      price: "",
      categories: [initialCategory],
      gender: "Women",
      stock: "10",
      description: "",
      image: "",
      discountPct: "",
      sizes: [],
      colors: [],
    });
    onShowFormChange(false);
  };

  return (
    <>
      <div className="flex items-end justify-between mb-8 gap-4 flex-wrap">
        <div>
          <div className="eyebrow mb-3">Catalogue · {brandName}</div>
          <h1 className="font-display text-4xl">Products</h1>
        </div>
        <button
          disabled={!canManage}
          onClick={() => onShowFormChange(!showForm)}
          className="inline-flex items-center gap-2 bg-foreground px-5 py-3 text-[11px] uppercase tracking-widest text-background"
        >
          <Plus className="h-3.5 w-3.5" />{" "}
          {canManage ? (showForm ? "Cancel" : "New product") : "Verification required"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={submit}
          className="mb-10 border border-border p-6 grid gap-6 md:grid-cols-[240px_1fr] bg-card"
          noValidate
        >
          <div>
            <div className="eyebrow mb-2">Product image</div>
            <label className="block aspect-[3/4] border border-dashed border-border overflow-hidden cursor-pointer bg-muted">
              {form.image ? (
                <img src={form.image} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground text-center px-4">
                  Click to upload
                  <br />
                  JPG or PNG · max 4MB
                </div>
              )}
              <input type="file" accept="image/*" onChange={onFile} className="hidden" />
            </label>
            {errors.image && <div className="mt-2 text-xs text-destructive">{errors.image}</div>}
          </div>
          <div className="space-y-5">
            <Field
              label="Product name"
              value={form.name}
              onChange={set("name")}
              required
              placeholder="Ivory Cashmere Knit"
              error={errors.name}
            />

            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Price (ZAR)"
                value={form.price}
                onChange={set("price")}
                required
                type="number"
                min="0"
                placeholder="2890"
                error={errors.price}
              />
              <Field
                label="Stock"
                value={form.stock}
                onChange={set("stock")}
                type="number"
                min="0"
                error={errors.stock}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <div className="eyebrow mb-2">Category</div>
                <select
                  value=""
                  onChange={(e) => addCategory(e.target.value)}
                  className="w-full border-b border-border bg-background py-2 text-sm text-foreground outline-none focus:border-foreground"
                >
                  <option value="" className="bg-background text-foreground">
                    Add a category
                  </option>
                  {categoryOptions
                    .filter((category) => !form.categories.includes(category))
                    .map((category) => (
                      <option
                        key={category}
                        value={category}
                        className="bg-background text-foreground"
                      >
                        {category}
                      </option>
                    ))}
                </select>
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.categories.map((category) => (
                    <span
                      key={category}
                      className="inline-flex items-center gap-2 border border-border px-2 py-1 text-xs"
                    >
                      {category}
                      <button
                        type="button"
                        aria-label={`Remove ${category} category`}
                        title={`Remove ${category}`}
                        disabled={form.categories.length === 1}
                        onClick={() => removeCategory(category)}
                        className="text-muted-foreground hover:text-foreground disabled:opacity-40"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Create a category"
                    aria-label="Custom category name"
                    className="min-w-0 flex-1 border-b border-border bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => addCategory(newCategory)}
                    className="border border-border px-3 py-2 text-[11px] uppercase tracking-widest hover:bg-secondary"
                  >
                    Add
                  </button>
                </div>
                {errors.categories && (
                  <div className="mt-2 text-xs text-destructive">{errors.categories}</div>
                )}
              </label>
              <label className="block">
                <div className="eyebrow mb-2">Gender</div>
                <select
                  value={form.gender}
                  onChange={set("gender")}
                  className="w-full border-b border-border bg-background py-2 text-sm text-foreground outline-none focus:border-foreground"
                >
                  {GENDERS.map((g) => (
                    <option key={g} className="bg-background text-foreground">
                      {g}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <div className="eyebrow mb-2">Sizes</div>
              <div className="flex flex-wrap gap-1.5">
                {availableSizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSize(s)}
                    className={`border px-3 py-1.5 text-[11px] uppercase tracking-widest ${form.sizes.includes(s) ? "border-foreground bg-foreground text-background" : "border-border"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {errors.sizes && <div className="mt-2 text-xs text-destructive">{errors.sizes}</div>}
            </div>

            <div>
              <div className="eyebrow mb-2">Colours</div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COLORS.map((c) => {
                  const active = form.colors.some((x) => x.name === c.name);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggleColor(c)}
                      className={`flex items-center gap-2 border px-2.5 py-1.5 text-[11px] uppercase tracking-widest ${active ? "border-foreground bg-foreground text-background" : "border-border"}`}
                    >
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-border"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
              {errors.colors && (
                <div className="mt-2 text-xs text-destructive">{errors.colors}</div>
              )}
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="block min-w-[150px] flex-1">
                  <span className="eyebrow mb-2 block">Custom colour name</span>
                  <input
                    value={customColorName}
                    onChange={(e) => setCustomColorName(e.target.value)}
                    placeholder="e.g. Sage"
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground"
                  />
                </label>
                <label className="block">
                  <span className="eyebrow mb-2 block">Swatch</span>
                  <input
                    type="color"
                    value={customColorHex}
                    onChange={(e) => setCustomColorHex(e.target.value)}
                    aria-label="Choose custom colour"
                    className="h-10 w-12 cursor-pointer border border-border bg-background p-1"
                  />
                </label>
                <button
                  type="button"
                  onClick={addCustomColor}
                  className="inline-flex items-center gap-2 border border-border px-3 py-2 text-[11px] uppercase tracking-widest hover:bg-secondary"
                >
                  <Plus className="h-3.5 w-3.5" /> Add colour
                </button>
              </div>
            </div>

            <Field
              label="Discount %"
              value={form.discountPct}
              onChange={set("discountPct")}
              type="number"
              min="0"
              max="90"
              placeholder="0"
              error={errors.discountPct}
            />

            <label className="block">
              <div className="eyebrow mb-2">Description</div>
              <textarea
                value={form.description}
                onChange={set("description")}
                rows={3}
                className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
              />
            </label>

            <button
              type="submit"
              className="bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background"
            >
              Publish product
            </button>
          </div>
        </form>
      )}

      {products.length === 0 ? (
        <div className="border border-dashed border-border py-20 text-center">
          <Package className="h-6 w-6 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            No products yet. Add your first piece to start selling.
          </p>
        </div>
      ) : (
        <div className="border border-border overflow-x-auto bg-card">
          <div className="grid min-w-[720px] grid-cols-[80px_1fr_140px_100px_120px_80px] items-center gap-4 border-b border-border px-4 py-3 text-[11px] uppercase tracking-widest text-muted-foreground">
            <div></div>
            <div>Product</div>
            <div>Price</div>
            <div>Stock</div>
            <div>Category</div>
            <div></div>
          </div>
          {products.map((p) => (
            <div
              key={p.id}
              className="grid min-w-[720px] grid-cols-[80px_1fr_140px_100px_120px_80px] items-center gap-4 border-b border-border px-4 py-3 last:border-0"
            >
              <img src={p.image} alt={p.name} className="h-16 w-14 object-cover" />
              <div className="min-w-0">
                <div className="text-sm truncate font-medium">{p.name}</div>
                <div className="text-xs text-muted-foreground line-clamp-1">
                  {p.gender} · {p.sizes.length} sizes · {p.colors.length} colours
                </div>
              </div>
              <input
                defaultValue={String(p.price)}
                type="number"
                min="1"
                onBlur={(e) => {
                  const nextPrice = parseFloat(e.target.value);
                  if (Number.isFinite(nextPrice) && nextPrice > 0) {
                    onUpdate(p.id, { price: nextPrice });
                  }
                }}
                className="border-b border-border bg-transparent py-1 text-sm outline-none focus:border-foreground"
              />
              <input
                defaultValue={String(p.stock)}
                type="number"
                min="0"
                onBlur={(e) => {
                  const nextStock = parseInt(e.target.value, 10);
                  if (Number.isFinite(nextStock) && nextStock >= 0) {
                    onUpdate(p.id, { stock: nextStock });
                  }
                }}
                className="border-b border-border bg-transparent py-1 text-sm outline-none focus:border-foreground w-16"
              />
              <div className="text-xs text-muted-foreground">
                {categoriesForProduct(p).join(", ")}
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (confirm(`Are you sure you want to permanently delete "${p.name}"? This item will be completely removed from your store catalogue.`)) {
                    await onRemove(p.id);
                  }
                }}
                aria-label={`Delete ${p.name}`}
                title={`Delete ${p.name}`}
                className="text-muted-foreground hover:text-destructive transition-colors p-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function SettingsTab({
  initial,
  onSave,
  onDeleteStorefront,
}: {
  initial: {
    brandName: string;
    brandTagline: string;
    brandLocation: string;
    logoUrl?: string;
    bannerUrl?: string;
    bankName?: string;
    branchCode?: string;
    accountNumberMasked?: string;
    accountHolderName?: string;
  };
  onSave: (v: {
    brandName: string;
    brandTagline: string;
    brandLocation: string;
    logoUrl?: string;
    bannerUrl?: string;
    bankName?: string;
    branchCode?: string;
    accountNumberMasked?: string;
    accountHolderName?: string;
  }) => void;
  onDeleteStorefront?: () => Promise<void>;
}) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  return (
    <>
      <div className="eyebrow mb-3">Storefront</div>
      <h1 className="font-display text-4xl mb-10">Settings</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(v);
          setSaved(true);
          setTimeout(() => setSaved(false), 1600);
        }}
        className="max-w-xl space-y-6 bg-card border border-border p-6"
      >
        <Field
          label="Brand name"
          value={v.brandName}
          onChange={(e) => setV({ ...v, brandName: e.target.value })}
        />
        <Field
          label="Tagline"
          value={v.brandTagline}
          onChange={(e) => setV({ ...v, brandTagline: e.target.value })}
        />
        <Field
          label="Location"
          value={v.brandLocation}
          onChange={(e) => setV({ ...v, brandLocation: e.target.value })}
        />

        <div className="border-t border-border pt-4 space-y-5">
          <div className="eyebrow mb-2">Store Branding & Visuals</div>
          <ImageUploadField
            label="Store Logo"
            value={v.logoUrl}
            onChange={(val) => setV({ ...v, logoUrl: val })}
            aspectRatioLabel="Square 1:1 (min 400×400px)"
            previewHeightClass="h-28"
          />
          <ImageUploadField
            label="Store Banner"
            value={v.bannerUrl}
            onChange={(val) => setV({ ...v, bannerUrl: val })}
            aspectRatioLabel="Landscape 3:1 (min 1200×400px)"
            previewHeightClass="h-36"
          />
        </div>

        <div className="border-t border-border pt-4">
          <div className="eyebrow mb-3">Banking & Payout Details (South Africa)</div>
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Bank Name"
              value={v.bankName || ""}
              onChange={(e) => setV({ ...v, bankName: e.target.value })}
              placeholder="e.g. First National Bank (FNB)"
            />
            <Field
              label="Branch Code"
              value={v.branchCode || ""}
              onChange={(e) => setV({ ...v, branchCode: e.target.value })}
              placeholder="e.g. 250655"
            />
          </div>
          <div className="grid grid-cols-2 gap-4 mt-3">
            <Field
              label="Account Holder"
              value={v.accountHolderName || ""}
              onChange={(e) => setV({ ...v, accountHolderName: e.target.value })}
              placeholder="Business or owner name"
            />
            <Field
              label="Account Number (Masked)"
              value={v.accountNumberMasked || ""}
              onChange={(e) => setV({ ...v, accountNumberMasked: e.target.value })}
              placeholder="e.g. ••••••9281"
            />
          </div>
        </div>

        <button className="bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background">
          {saved ? "Saved ✓" : "Save changes"}
        </button>
      </form>

      {/* Danger Zone: Storefront Deletion */}
      <div className="max-w-xl mt-12 rounded-lg border border-rose-500/30 bg-rose-500/5 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-rose-500" />
          <h2 className="font-display text-lg text-rose-600 dark:text-rose-400">Danger Zone: Storefront Deletion</h2>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Closing and deleting your storefront will immediately delist all your catalog products, remove your designer brand profile, and revert your account to a standard customer profile.
        </p>
        <button
          type="button"
          onClick={() => {
            setShowDeleteModal(true);
            setDeleteConfirmationInput("");
          }}
          className="rounded border border-rose-600 bg-rose-600/10 px-4 py-2 text-xs uppercase tracking-wider font-semibold text-rose-600 hover:bg-rose-600 hover:text-white transition"
        >
          Delete Storefront & Close Atelier
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-xl text-foreground">Confirm Storefront Deletion</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              This action is permanent and cannot be undone. To confirm deletion of <strong className="text-foreground">{v.brandName || "your storefront"}</strong>, please type <code className="font-mono font-bold text-rose-500">DELETE</code> below:
            </p>
            <input
              type="text"
              value={deleteConfirmationInput}
              onChange={(e) => setDeleteConfirmationInput(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="w-full border border-border bg-background p-2.5 text-xs text-foreground font-mono outline-none focus:border-rose-500"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="border border-border px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmationInput.trim() !== "DELETE" || isDeleting}
                onClick={async () => {
                  if (onDeleteStorefront) {
                    setIsDeleting(true);
                    await onDeleteStorefront();
                    setIsDeleting(false);
                  }
                }}
                className="bg-rose-600 px-4 py-2 text-xs uppercase tracking-wider font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {isDeleting ? "Deleting..." : "Permanently Delete Store"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <div className="eyebrow mb-2">{label}</div>
      <input
        {...props}
        aria-invalid={!!error}
        className={`w-full border-b bg-transparent py-2 text-sm outline-none focus:border-foreground ${error ? "border-destructive" : "border-border"}`}
      />
      {error && <div className="mt-1 text-xs text-destructive">{error}</div>}
    </label>
  );
}
