import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useOrders } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { formatZAR } from "@/lib/mock-data";
import { calculateVatBreakdown } from "@shared/constants/pricing";
import { Printer, FileText } from "lucide-react";

export const Route = createFileRoute("/account/invoices")({
  head: () => ({ meta: [{ title: "Tax Invoices — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <InvoicesPage />
    </RequireRole>
  ),
});

function InvoicesPage() {
  const { user } = useAuth();
  const { getOrdersByCustomer } = useOrders();
  const orders = user ? getOrdersByCustomer(user.id) : [];

  return (
    <AccountLayout title="Invoices">
      {orders.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-20 text-center">
          <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 font-display text-3xl">No tax invoices yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Tax invoices for your completed purchases will be generated automatically here.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="eyebrow mb-2">Generated Tax Invoices ({orders.length})</div>
          {orders.map((order) => (
            <div key={order.id} className="border border-border p-6 bg-card space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                  <div className="eyebrow">Tax Invoice</div>
                  <div className="font-mono text-base font-medium">{order.orderNumber}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Date: {new Date(order.placedAt).toLocaleDateString("en-ZA")} · VAT Reg:
                    4900192831
                  </div>
                </div>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 border border-border px-4 py-2 text-xs uppercase tracking-widest hover:bg-foreground hover:text-background"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Invoice
                </button>
              </div>

              <div className="grid gap-6 md:grid-cols-2 text-xs">
                <div>
                  <div className="eyebrow mb-1">Billed To</div>
                  <div className="font-medium text-foreground">{order.customerName}</div>
                  <div className="text-muted-foreground">{order.customerEmail}</div>
                  <div className="text-muted-foreground mt-1">
                    {order.shippingAddress.street}, {order.shippingAddress.city},{" "}
                    {order.shippingAddress.province}
                  </div>
                </div>
                <div>
                  <div className="eyebrow mb-1">Marketplace Merchant</div>
                  <div className="font-medium text-foreground">FrashionCart S.A. (Pty) Ltd</div>
                  <div className="text-muted-foreground">
                    Cape Town / Johannesburg, South Africa
                  </div>
                  <div className="text-muted-foreground mt-1">support@frashioncart.co.za</div>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-border">
                <div className="grid grid-cols-[1fr_80px_100px] gap-4 border-b border-border px-4 py-2 text-[10px] uppercase tracking-widest text-muted-foreground bg-muted/40">
                  <div>Item Description & Seller</div>
                  <div className="text-center">Qty</div>
                  <div className="text-right">Amount</div>
                </div>
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[1fr_80px_100px] gap-4 border-b border-border px-4 py-3 last:border-0 text-xs"
                  >
                    <div>
                      <div className="font-medium">{item.productName}</div>
                      <div className="text-muted-foreground text-[11px]">
                        Brand: {item.brandName} · {item.size ? `Size ${item.size}` : "One Size"}
                      </div>
                    </div>
                    <div className="text-center">{item.quantity}</div>
                    <div className="text-right font-mono">{formatZAR(item.lineTotal)}</div>
                  </div>
                ))}
              </div>

              {/* Invoice Totals */}
              <div className="flex justify-end text-xs">
                <div className="w-64 space-y-1.5 border-t border-border pt-3">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal (Excl. VAT)</span>
                    <span>{formatZAR(calculateVatBreakdown(order.subtotal).netAmount)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>15% SA VAT Portion</span>
                    <span>{formatZAR(calculateVatBreakdown(order.totalAmount).vatAmount)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span>
                      {order.shippingFee === 0 ? "Complimentary" : formatZAR(order.shippingFee)}
                    </span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span>−{formatZAR(order.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-medium text-foreground pt-2 border-t border-border">
                    <span>Total Amount Paid (Incl. VAT)</span>
                    <span>{formatZAR(order.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
}
