import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useOrders } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { formatZAR } from "@/lib/mock-data";
import { calculateVatBreakdown } from "@shared/constants/pricing";
import { Printer, FileText, Download } from "lucide-react";

export const Route = createFileRoute("/account/invoices")({
  head: () => ({ meta: [{ title: "Tax Invoices — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <InvoicesPage />
    </RequireRole>
  ),
});

function InvoicesPage() {
  const { user } = useAuth();
  const { getOrdersByCustomer } = useOrders();
  const orders = user ? getOrdersByCustomer(user.id) : [];

  return (
    <AccountLayout title="Tax Invoices">
      {orders.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-20 text-center max-w-2xl mx-auto">
          <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 font-display text-3xl">No tax invoices yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Official South African tax invoices for your completed purchases will be generated automatically here.
          </p>
        </div>
      ) : (
        <div className="space-y-8 max-w-3xl">
          <div className="eyebrow mb-2">Generated Tax Invoices ({orders.length})</div>
          {orders.map((order) => {
            const street = order.shippingAddress?.street || order.shippingAddress?.line1 || "Street Address";
            const city = order.shippingAddress?.city || "";
            const prov = order.shippingAddress?.province || "";
            const vatBreakdown = calculateVatBreakdown(order.totalAmount);
            const netSubtotal = calculateVatBreakdown(order.subtotal).netAmount;

            return (
              <div key={order.id} className="border border-border p-6 bg-card space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <div className="eyebrow">Official Tax Invoice</div>
                    <div className="font-mono text-base font-semibold">{order.orderNumber}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Issue Date: {new Date(order.placedAt).toLocaleDateString("en-ZA")} · VAT Reg No: 4900192831 · {order.paymentMethod === "cod" ? "Cash on Delivery" : order.paymentMethod.toUpperCase()} ({order.paymentStatus === "paid" ? "Paid" : "Pending Courier Collection"})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 border border-border px-4 py-2 text-xs uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors font-medium"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                  </button>
                </div>

                <div className="grid gap-6 md:grid-cols-2 text-xs">
                  <div>
                    <div className="eyebrow mb-1">Billed To (Customer)</div>
                    <div className="font-medium text-foreground">{order.customerName}</div>
                    <div className="text-muted-foreground">{order.customerEmail}</div>
                    <div className="text-muted-foreground mt-1">
                      {street}, {city}, {prov}
                    </div>
                  </div>
                  <div>
                    <div className="eyebrow mb-1">Marketplace Merchant</div>
                    <div className="font-medium text-foreground">FrashionCart S.A. (Pty) Ltd</div>
                    <div className="text-muted-foreground">
                      Cape Town / Johannesburg, South Africa
                    </div>
                    <div className="text-muted-foreground mt-1">support@frashioncart.co.za · Reg: 2026/019283/07</div>
                  </div>
                </div>

                {/* Items Table */}
                <div className="border border-border">
                  <div className="grid grid-cols-[1fr_80px_110px] gap-4 border-b border-border px-4 py-2.5 text-[10px] uppercase tracking-widest text-muted-foreground bg-muted/40 font-medium">
                    <div>Item Description & Seller</div>
                    <div className="text-center">Qty</div>
                    <div className="text-right">Amount (ZAR)</div>
                  </div>
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[1fr_80px_110px] gap-4 border-b border-border px-4 py-3 last:border-0 text-xs"
                    >
                      <div>
                        <div className="font-medium">{item.productName}</div>
                        <div className="text-muted-foreground text-[11px]">
                          Label: {item.brandName} {item.size ? `· Size ${item.size}` : ""} {item.color ? `· ${item.color}` : ""}
                        </div>
                      </div>
                      <div className="text-center">{item.quantity}</div>
                      <div className="text-right font-mono font-medium">{formatZAR(item.lineTotal)}</div>
                    </div>
                  ))}
                </div>

                {/* Invoice Totals Breakdown */}
                <div className="flex justify-end text-xs">
                  <div className="w-72 space-y-2 border-t border-border pt-3">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal (Excl. VAT)</span>
                      <span className="font-mono">{formatZAR(netSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>15% SA VAT Portion</span>
                      <span className="font-mono">{formatZAR(vatBreakdown.vatAmount)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Delivery (South Africa)</span>
                      <span className="font-mono">
                        {order.shippingFee === 0 ? "Complimentary" : formatZAR(order.shippingFee)}
                      </span>
                    </div>
                    {order.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Discount / Voucher</span>
                        <span className="font-mono">−{formatZAR(order.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-semibold text-foreground pt-2 border-t border-border">
                      <span>
                        {order.paymentMethod === "cod" && order.paymentStatus === "pending"
                          ? "Amount Payable on Delivery (Incl. 15% VAT)"
                          : "Total Paid (Incl. 15% VAT)"}
                      </span>
                      <span className="font-mono">{formatZAR(order.totalAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AccountLayout>
  );
}
