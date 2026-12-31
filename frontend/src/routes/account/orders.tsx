import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useOrders, type Order } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { useMessaging } from "@/lib/messaging-store";
import { formatZAR } from "@/lib/mock-data";
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RotateCcw,
  ShoppingBag,
  MessageSquare,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/orders")({
  head: () => ({ meta: [{ title: "My Orders — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <CustomerOrdersPage />
    </RequireRole>
  ),
});

function CustomerOrdersPage() {
  const { user } = useAuth();
  const { getOrdersByCustomer, cancelOrder } = useOrders();
  const { sendDirectMessage } = useMessaging();
  const customerOrders = user ? getOrdersByCustomer(user.id) : [];
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelModalOrder, setCancelModalOrder] = useState<any | null>(null);
  const [contactOrder, setContactOrder] = useState<Order | null>(null);
  const [contactBody, setContactBody] = useState("");
  const [contactNotice, setContactNotice] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(
    customerOrders[0]?.id || null,
  );

  const filteredOrders = customerOrders.filter((order) => {
    if (filterStatus === "all") return true;
    return order.status === filterStatus;
  });

  return (
    <AccountLayout title="Orders">
      {customerOrders.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-20 text-center max-w-2xl mx-auto">
          <Package className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 font-display text-3xl">No orders yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your completed purchases will appear here with live courier tracking, invoice receipts, and return options.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-block bg-foreground text-background px-6 py-3 text-[11px] uppercase tracking-widest font-medium"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="eyebrow">Order History ({customerOrders.length})</div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2 text-xs">
              {["all", "processing", "shipped", "delivered", "cancelled"].map((status) => (
                <button
                  type="button"
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1.5 uppercase tracking-widest text-[10px] rounded-sm transition-colors ${
                    filterStatus === status
                      ? "bg-foreground text-background font-medium"
                      : "border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
              No orders found matching "{filterStatus}".
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isExpanded = expandedOrderId === order.id;
              const street = order.shippingAddress?.street || order.shippingAddress?.line1 || "Street Address";
              const city = order.shippingAddress?.city || "";
              const prov = order.shippingAddress?.province || "";
              const postal = order.shippingAddress?.postalCode || "";

              return (
                <div key={order.id} className="border border-border bg-card">
                  {/* Order Summary Header */}
                  <div
                    onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                    className="p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-secondary/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-medium">{order.orderNumber}</span>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Placed on{" "}
                        {new Date(order.placedAt).toLocaleDateString("en-ZA", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        · {order.items.length} item{order.items.length === 1 ? "" : "s"}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm font-medium font-mono">{formatZAR(order.totalAmount)}</div>
                        <div
                          className={`text-xs capitalize font-medium ${
                            order.paymentStatus === "paid"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : order.paymentStatus === "refunded"
                              ? "text-purple-600 dark:text-purple-400"
                              : order.paymentStatus === "failed"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {order.paymentStatus === "refunded"
                            ? "Refund Reconciled"
                            : order.paymentMethod === "cod" && order.paymentStatus === "pending"
                            ? "COD · Due on delivery"
                            : order.paymentMethod === "cod" && order.paymentStatus === "failed"
                            ? "COD · Collection Cancelled"
                            : order.paymentStatus}
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="border-t border-border p-5 space-y-6 bg-background">
                      {/* Item list split by seller */}
                      <div className="space-y-4">
                        <div className="eyebrow">Purchased Items</div>
                        {order.items.map((item) => (
                          <div key={item.id} className="flex gap-4 border border-border p-4 bg-card">
                            <img
                              src={item.productImage}
                              alt={item.productName}
                              className="h-20 w-16 object-cover bg-muted shrink-0"
                            />
                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                <div className="flex justify-between items-start gap-2">
                                  <div>
                                    <div className="eyebrow">{item.brandName}</div>
                                    <Link
                                      to="/product/$id"
                                      params={{ id: item.productId }}
                                      className="text-sm font-medium truncate block hover:underline"
                                    >
                                      {item.productName}
                                    </Link>
                                  </div>
                                  <span className="text-sm font-medium font-mono">
                                    {formatZAR(item.lineTotal)}
                                  </span>
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                  {item.size ? `Size: ${item.size}` : "One Size"}{" "}
                                  {item.color ? `· ${item.color}` : ""} · Qty: {item.quantity}
                                </div>
                              </div>

                              {/* Tracking info if shipped */}
                              <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span>
                                    Fulfillment: <strong className="capitalize">{item.status}</strong>
                                  </span>
                                </div>
                                {item.trackingNumber && (
                                  <div className="text-muted-foreground font-mono">
                                    {item.carrier || "The Courier Guy"}: {item.trackingNumber}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Shipping Address & Totals Breakdown */}
                      <div className="grid gap-6 md:grid-cols-2 pt-4 border-t border-border text-xs">
                        <div>
                          <div className="eyebrow mb-2">Delivery Destination</div>
                          <div className="font-medium text-foreground">
                            {order.shippingAddress?.fullName || order.customerName}
                          </div>
                          <div className="text-muted-foreground mt-0.5">
                            {street},{" "}
                            {order.shippingAddress?.suburb ? `${order.shippingAddress.suburb}, ` : ""}
                            {city}, {prov} {postal}
                          </div>
                          {order.shippingAddress?.phone && (
                            <div className="text-muted-foreground mt-1">
                              Tel: {order.shippingAddress.phone}
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5 border-t md:border-t-0 md:border-l md:border-border md:pl-6 pt-4 md:pt-0">
                          <div className="eyebrow mb-2">Financial Breakdown</div>
                          <div className="flex justify-between text-muted-foreground">
                            <span>Payment Method</span>
                            <span className="font-medium text-foreground">
                              {order.paymentMethod === "cod"
                                ? "Cash on Delivery"
                                : order.paymentMethod.toUpperCase()}
                            </span>
                          </div>
                          <div className="flex justify-between text-muted-foreground">
                            <span>Payment Status</span>
                            <span
                              className={`font-medium ${
                                order.paymentStatus === "paid"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {order.paymentMethod === "cod" && order.paymentStatus === "pending"
                                ? "Due upon courier delivery"
                                : order.paymentStatus === "paid"
                                  ? "Paid in full"
                                  : "Pending"}
                            </span>
                          </div>
                          <div className="flex justify-between text-muted-foreground pt-1 border-t border-border/50">
                            <span>Subtotal</span>
                            <span className="font-mono">{formatZAR(order.subtotal)}</span>
                          </div>
                          <div className="flex justify-between text-muted-foreground">
                            <span>Shipping (South Africa)</span>
                            <span className="font-mono">
                              {order.shippingFee === 0
                                ? "Complimentary"
                                : formatZAR(order.shippingFee)}
                            </span>
                          </div>
                          {order.discountAmount > 0 && (
                            <div className="flex justify-between text-emerald-600">
                              <span>Discount</span>
                              <span className="font-mono">−{formatZAR(order.discountAmount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-sm font-medium text-foreground pt-2 border-t border-border">
                            <span>Total (Incl. 15% VAT)</span>
                            <span className="font-mono">{formatZAR(order.totalAmount)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border">
                        <div className="flex items-center gap-4">
                          <Link
                            to="/account/returns"
                            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground underline underline-offset-4"
                          >
                            <RotateCcw className="h-3 w-3" /> Return or Exchange Items
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setContactOrder(order);
                              setContactBody("");
                              setContactNotice(null);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-primary hover:opacity-80 underline underline-offset-4"
                          >
                            <MessageSquare className="h-3 w-3" /> Contact Seller
                          </button>
                          {order.status !== "delivered" && order.status !== "cancelled" && order.status !== "shipped" && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelModalOrder(order);
                                setCancelReason("");
                              }}
                              className="text-xs uppercase tracking-widest text-rose-600 hover:text-rose-700 dark:text-rose-400 font-medium underline underline-offset-4"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                        <Link
                          to="/account/invoices"
                          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-foreground hover:opacity-75 font-medium underline underline-offset-4"
                        >
                          Tax Invoice Receipt <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Contact Seller Modal */}
      {contactOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="font-display text-lg text-foreground">
              Message {contactOrder.items[0]?.brandName || "Seller"} — Order #{contactOrder.orderNumber}
            </h3>
            <textarea
              rows={4}
              value={contactBody}
              onChange={(e) => setContactBody(e.target.value)}
              placeholder="Write your question about delivery, sizing, or packaging..."
              className="w-full border border-border bg-background p-2.5 text-xs text-foreground outline-none focus:border-foreground"
            />
            {contactNotice && <p className="text-xs text-primary">{contactNotice}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setContactOrder(null)}
                className="border border-border px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  const first = contactOrder.items[0];
                  if (!first) return;
                  const res = await sendDirectMessage({
                    sellerId: first.sellerId,
                    sellerName: first.brandName,
                    brandSlug: first.brandSlug,
                    orderId: contactOrder.id,
                    orderNumber: contactOrder.orderNumber,
                    subject: `Order #${contactOrder.orderNumber} enquiry`,
                    body: contactBody,
                  });
                  if (res.ok) {
                    setContactBody("");
                    setContactNotice("Message delivered to seller dashboard & Messages inbox.");
                  } else {
                    setContactNotice(res.error);
                  }
                }}
                className="bg-foreground text-background px-4 py-2 text-xs uppercase tracking-wider font-semibold"
              >
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Confirmation Modal */}
      {cancelModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="font-display text-lg text-foreground">Cancel Order #{cancelModalOrder.orderNumber}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to cancel this order?
              {cancelModalOrder.paymentMethod === "cod"
                ? " Cash-on-delivery money collection will be revoked."
                : ` A refund of ${formatZAR(cancelModalOrder.totalAmount)} will be reconciled to your original payment method.`}
            </p>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground block">
                Reason for cancellation (optional)
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Ordered wrong size, changed mind"
                className="w-full border border-border bg-background p-2.5 text-xs text-foreground outline-none focus:border-foreground"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="border border-border px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancellingOrderId === cancelModalOrder.id}
                onClick={async () => {
                  setCancellingOrderId(cancelModalOrder.id);
                  await cancelOrder(cancelModalOrder.id, cancelReason || "Customer cancelled order", "customer");
                  setCancellingOrderId(null);
                  setCancelModalOrder(null);
                }}
                className="bg-rose-600 px-4 py-2 text-xs uppercase tracking-wider font-semibold text-white hover:bg-rose-700"
              >
                {cancellingOrderId === cancelModalOrder.id ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}

function StatusBadge({ status }: { status: string }) {
  let colorClass = "bg-secondary text-foreground";
  if (status === "delivered")
    colorClass = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  if (status === "shipped")
    colorClass = "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
  if (status === "processing" || status === "confirmed")
    colorClass = "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  if (status === "cancelled")
    colorClass = "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300";

  return (
    <span
      className={`px-2.5 py-0.5 text-[10px] uppercase tracking-widest font-medium rounded-sm ${colorClass}`}
    >
      {status}
    </span>
  );
}
