import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useOrders, type Order } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { formatZAR } from "@/lib/mock-data";
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/orders")({
  head: () => ({ meta: [{ title: "My orders — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <CustomerOrdersPage />
    </RequireRole>
  ),
});

function CustomerOrdersPage() {
  const { user } = useAuth();
  const { getOrdersByCustomer } = useOrders();
  const customerOrders = user ? getOrdersByCustomer(user.id) : [];
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(
    customerOrders[0]?.id || null,
  );

  return (
    <AccountLayout title="Orders">
      {customerOrders.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-20 text-center">
          <Package className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 font-display text-3xl">No orders yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your completed purchases will appear here with delivery tracking and invoice receipts.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-block bg-foreground text-background px-6 py-3 text-[11px] uppercase tracking-widest"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="eyebrow mb-2">Order History ({customerOrders.length})</div>
          {customerOrders.map((order) => {
            const isExpanded = expandedOrderId === order.id;
            return (
              <div key={order.id} className="border border-border bg-card">
                {/* Order Summary Header */}
                <div
                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                  className="p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-secondary/50 transition-colors"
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
                      <div className="text-sm font-medium">{formatZAR(order.totalAmount)}</div>
                      <div className="text-xs text-emerald-600 capitalize">
                        {order.paymentStatus}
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
                        <div key={item.id} className="flex gap-4 border border-border p-4">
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
                                <span className="text-sm font-medium">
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
                                  Status: <strong className="capitalize">{item.status}</strong>
                                </span>
                              </div>
                              {item.trackingNumber && (
                                <div className="text-muted-foreground font-mono">
                                  {item.carrier || "Courier"}: {item.trackingNumber}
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
                        <div className="eyebrow mb-2">Delivery Address</div>
                        <div className="font-medium text-foreground">
                          {order.shippingAddress.fullName}
                        </div>
                        <div className="text-muted-foreground mt-0.5">
                          {order.shippingAddress.street},{" "}
                          {order.shippingAddress.suburb ? `${order.shippingAddress.suburb}, ` : ""}
                          {order.shippingAddress.city}, {order.shippingAddress.province},{" "}
                          {order.shippingAddress.postalCode}
                        </div>
                        <div className="text-muted-foreground mt-1">
                          Mobile: {order.shippingAddress.phone}
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t md:border-t-0 md:border-l md:border-border md:pl-6 pt-4 md:pt-0">
                        <div className="eyebrow mb-2">Financial Breakdown</div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Subtotal</span>
                          <span>{formatZAR(order.subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Shipping Fee</span>
                          <span>
                            {order.shippingFee === 0
                              ? "Complimentary"
                              : formatZAR(order.shippingFee)}
                          </span>
                        </div>
                        {order.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-600">
                            <span>Discount</span>
                            <span>−{formatZAR(order.discountAmount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-medium text-foreground pt-2 border-t border-border">
                          <span>Total Amount</span>
                          <span>{formatZAR(order.totalAmount)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <Link
                        to="/account/invoices"
                        className="text-xs uppercase tracking-widest underline underline-offset-4 flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        View Invoice Receipt <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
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

  return (
    <span
      className={`px-2.5 py-0.5 text-[10px] uppercase tracking-widest font-medium rounded-sm ${colorClass}`}
    >
      {status}
    </span>
  );
}
