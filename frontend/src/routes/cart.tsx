import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useCart } from "@/lib/cart-store";
import { useAuth } from "@/lib/auth-store";
import { useOrders, type Order } from "@/lib/orders-store";
import { formatZAR } from "@/lib/mock-data";
import { calculateOrderTotals } from "@shared/constants/pricing";
import {
  X,
  Minus,
  Plus,
  Bookmark,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Building2,
  Truck,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Your bag — FrashionCart S.A" }] }),
  component: CartPage,
});

function CartPage() {
  const {
    detailed,
    setQty,
    remove,
    subtotal,
    count,
    clear,
    moveToSaved,
    moveToCart,
    removeSaved,
    savedDetailed,
    hasMissingSize,
  } = useCart();
  const { user } = useAuth();
  const { createOrder } = useOrders();
  const navigate = useNavigate();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponErr, setCouponErr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "eft" | "yoco" | "payfast">("card");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Address state
  const defaultAddress = user?.addresses[0];
  const [addressForm, setAddressForm] = useState({
    fullName: user ? `${user.firstName} ${user.lastName}` : "",
    street: defaultAddress?.street || "",
    suburb: defaultAddress?.suburb || "",
    city: defaultAddress?.city || "Johannesburg",
    province: defaultAddress?.province || "Gauteng",
    postalCode: defaultAddress?.postalCode || "2000",
    phone: user?.phone || "+27 82 000 0000",
  });
  const [emailInput, setEmailInput] = useState(user?.email || "");
  const [formErr, setFormErr] = useState("");

  const totals = calculateOrderTotals(subtotal, couponApplied ? "WELCOME10" : undefined);
  const shipping = totals.shippingFee;
  const discount = totals.discountAmount;
  const total = totals.totalAmount;

  // Group detailed items by seller brand for multi-vendor clear layout
  const itemsByBrand = detailed.reduce(
    (acc, item) => {
      const brand = item.product.brand;
      if (!acc[brand]) acc[brand] = [];
      acc[brand].push(item);
      return acc;
    },
    {} as Record<string, typeof detailed>,
  );

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (couponCode.trim().toUpperCase() === "WELCOME10") {
      setCouponApplied(true);
      setCouponErr("");
    } else {
      setCouponErr("Invalid code. Try 'WELCOME10' for 10% off.");
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!addressForm.fullName || !addressForm.street || !addressForm.city || !addressForm.phone) {
      setFormErr("Please complete all required shipping fields.");
      return;
    }
    const emailToUse = user?.email || emailInput.trim();
    if (!emailToUse || !emailToUse.includes("@")) {
      setFormErr("Please provide a valid email address for order confirmation.");
      return;
    }

    setFormErr("");
    setIsSubmitting(true);

    const shippingAddressObj = {
      id: `addr_${Date.now()}`,
      label: "Delivery Address",
      fullName: addressForm.fullName,
      street: addressForm.street,
      suburb: addressForm.suburb,
      city: addressForm.city,
      province: addressForm.province,
      postalCode: addressForm.postalCode,
      phone: addressForm.phone,
    };

    const res = await createOrder({
      customerId: user?.id || `guest_${Date.now()}`,
      customerName: addressForm.fullName,
      customerEmail: emailToUse,
      cartLines: detailed,
      shippingAddress: shippingAddressObj,
      paymentMethod,
      couponCode: couponApplied ? "WELCOME10" : undefined,
    });

    setIsSubmitting(false);

    if (res.ok) {
      clear();
      setCheckoutOpen(false);
      setPlacedOrder(res.order);
    } else {
      setFormErr(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-[1400px] px-6 py-12 md:px-10">
        <div className="eyebrow mb-3">Your bag</div>
        <h1 className="font-display text-5xl md:text-6xl mb-12">
          Bag <span className="text-muted-foreground">({count})</span>
        </h1>

        {placedOrder ? (
          <div className="border border-border p-8 md:p-12 max-w-3xl mx-auto my-8 bg-card shadow-sm">
            <div className="flex items-center gap-3 text-emerald-600 mb-4">
              <CheckCircle2 className="h-8 w-8" />
              <div className="eyebrow text-emerald-600">Order Confirmed</div>
            </div>
            <h2 className="font-display text-4xl md:text-5xl">Thank you for your purchase.</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              We have sent an order confirmation to{" "}
              <strong className="text-foreground">{placedOrder.customerEmail}</strong>.
            </p>

            <div className="mt-8 border-t border-b border-border py-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Reference</span>
                <span className="font-mono font-medium">{placedOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method</span>
                <span className="capitalize">{placedOrder.paymentMethod} (Verified)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Destination</span>
                <span>
                  {placedOrder.shippingAddress.street}, {placedOrder.shippingAddress.city}
                </span>
              </div>
              <div className="flex justify-between font-medium text-base pt-3 border-t border-border">
                <span>Total Amount Paid</span>
                <span>{formatZAR(placedOrder.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-8">
              <div className="eyebrow mb-3">Sellers fulfilling your order</div>
              <div className="space-y-4">
                {Object.entries(
                  placedOrder.items.reduce(
                    (acc, item) => {
                      if (!acc[item.brandName]) acc[item.brandName] = [];
                      acc[item.brandName].push(item);
                      return acc;
                    },
                    {} as Record<string, typeof placedOrder.items>,
                  ),
                ).map(([brand, items]) => (
                  <div key={brand} className="border border-border p-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-medium text-sm">{brand}</span>
                      <span className="text-xs uppercase tracking-widest bg-secondary px-2 py-0.5">
                        Est. Delivery: 3–5 Days
                      </span>
                    </div>
                    {items.map((i) => (
                      <div
                        key={i.id}
                        className="text-xs text-muted-foreground flex justify-between py-1"
                      >
                        <span>
                          {i.productName} ({i.size ? `Size ${i.size}` : "One Size"}) × {i.quantity}
                        </span>
                        <span>{formatZAR(i.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/account/orders"
                className="bg-foreground text-background px-6 py-3 text-[11px] uppercase tracking-widest inline-flex items-center gap-2"
              >
                Track in Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/shop"
                className="border border-border px-6 py-3 text-[11px] uppercase tracking-widest"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : detailed.length === 0 ? (
          <div className="border-y border-border py-24 text-center">
            <p className="text-muted-foreground mb-6">Your bag is empty.</p>
            <Link
              to="/shop"
              className="border-b border-foreground pb-0.5 text-xs uppercase tracking-widest"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="grid gap-12 md:grid-cols-3">
            <div className="md:col-span-2 divide-y divide-border border-y border-border">
              {detailed.map(({ lineId, product, qty, size, color, unitPrice }) => (
                <div key={lineId} className="flex gap-5 py-6">
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    className="block w-24 md:w-32 shrink-0 bg-muted"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover aspect-[3/4]"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <div className="eyebrow mb-1">{product.brand}</div>
                        <div className="text-sm truncate font-medium">{product.name}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {size ? (
                            `Size ${size}`
                          ) : product.sizes.length > 1 ? (
                            <span className="text-destructive font-medium">Select a size</span>
                          ) : (
                            "One size"
                          )}
                          {color && ` · ${color}`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {product.stock > 5 ? "In stock" : `Only ${product.stock} left`} · Est.
                          delivery 3–5 business days
                        </div>
                      </div>
                      <button
                        onClick={() => remove(lineId)}
                        aria-label="Remove from bag"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center border border-border">
                          <button
                            onClick={() => setQty(lineId, qty - 1)}
                            className="p-2"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center text-sm" aria-live="polite">
                            {qty}
                          </span>
                          <button
                            onClick={() => setQty(lineId, qty + 1)}
                            className="p-2"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => moveToSaved(lineId)}
                          className="text-[11px] uppercase tracking-widest inline-flex items-center gap-1.5 hover:opacity-70"
                        >
                          <Bookmark className="h-3.5 w-3.5" /> Save for later
                        </button>
                      </div>
                      <div className="text-sm font-medium">{formatZAR(unitPrice * qty)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="md:pl-8">
              <div className="border border-border p-6 sticky top-24">
                <div className="eyebrow mb-4">Summary</div>
                <div className="space-y-2.5 text-sm">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4">
                    <span className="min-w-0">Subtotal</span>
                    <span className="whitespace-nowrap text-right">{formatZAR(subtotal)}</span>
                  </div>
                  <div className="space-y-1">
                    <span className="block">Shipping</span>
                    <span className="block whitespace-nowrap text-muted-foreground">
                      {shipping === 0 ? "Complimentary" : formatZAR(shipping)}
                    </span>
                  </div>
                  {couponApplied && (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 text-emerald-600">
                      <span className="min-w-0">Promo Discount (10%)</span>
                      <span className="whitespace-nowrap text-right">−{formatZAR(discount)}</span>
                    </div>
                  )}
                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-border pt-4 text-base font-medium">
                    <span className="min-w-0">Total</span>
                    <span className="whitespace-nowrap text-right">{formatZAR(total)}</span>
                  </div>
                </div>

                <form onSubmit={handleApplyCoupon} className="mt-6 pt-4 border-t border-border">
                  <div className="eyebrow mb-2">Promo Code</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. WELCOME10"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="border border-border px-3 py-1.5 text-xs uppercase w-full bg-transparent outline-none focus:border-foreground"
                    />
                    <button
                      type="submit"
                      className="border border-foreground px-3 py-1.5 text-[10px] uppercase tracking-widest hover:bg-foreground hover:text-background"
                    >
                      Apply
                    </button>
                  </div>
                  {couponErr && <div className="text-xs text-destructive mt-1.5">{couponErr}</div>}
                  {couponApplied && (
                    <div className="text-xs text-emerald-600 mt-1.5">10% discount applied!</div>
                  )}
                </form>

                <button
                  disabled={hasMissingSize}
                  onClick={() => setCheckoutOpen(true)}
                  className="mt-6 w-full bg-foreground py-4 text-[11px] tracking-[0.2em] uppercase text-background transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {hasMissingSize ? "Select sizes to checkout" : "Proceed to Checkout"}
                </button>
                <p className="mt-4 text-[11px] text-muted-foreground text-center">
                  Includes South African VAT & multi-vendor buyer protection.
                </p>
              </div>
            </aside>
          </div>
        )}

        {savedDetailed.length > 0 && !placedOrder && (
          <section className="mt-20">
            <div className="eyebrow mb-3">For later</div>
            <h2 className="font-display text-3xl md:text-4xl mb-8">Saved items</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {savedDetailed.map(({ lineId, product, size, color, unitPrice }) => (
                <div key={lineId} className="flex gap-4 border border-border p-4">
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    className="block w-24 shrink-0 bg-muted"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover aspect-[3/4]"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="eyebrow">{product.brand}</div>
                    <div className="text-sm truncate">{product.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {size ? `Size ${size}` : ""} {color ? `· ${color}` : ""}
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <div className="text-sm font-medium">{formatZAR(unitPrice)}</div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => moveToCart(lineId)}
                          className="text-[11px] uppercase tracking-widest inline-flex items-center gap-1.5 hover:opacity-70"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Move to bag
                        </button>
                        <button
                          onClick={() => removeSaved(lineId)}
                          aria-label="Remove"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* CHECKOUT MODAL */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-foreground/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-background border border-border w-full max-w-2xl p-6 md:p-8 max-h-[90vh] overflow-y-auto relative shadow-xl">
            <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
              <div>
                <div className="eyebrow">Checkout</div>
                <h2 className="font-display text-3xl">Complete your order.</h2>
              </div>
              <button onClick={() => setCheckoutOpen(false)} aria-label="Close modal">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-6">
              {/* Order breakdown by seller */}
              <div className="border border-border p-4 bg-muted/40">
                <div className="eyebrow mb-2">
                  Order Breakdown ({Object.keys(itemsByBrand).length} Brands)
                </div>
                {Object.entries(itemsByBrand).map(([brandName, lines]) => (
                  <div key={brandName} className="py-2 border-b border-border last:border-0">
                    <div className="text-xs font-medium uppercase tracking-wider">{brandName}</div>
                    {lines.map((l) => (
                      <div
                        key={l.lineId}
                        className="flex justify-between text-xs text-muted-foreground mt-1"
                      >
                        <span>
                          {l.product.name} ({l.size || "One Size"}) × {l.qty}
                        </span>
                        <span>{formatZAR(l.unitPrice * l.qty)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Customer Contact */}
              {!user && (
                <div>
                  <div className="eyebrow mb-2">Email Address</div>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.co.za"
                    className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                  />
                </div>
              )}

              {/* Shipping Address */}
              <div>
                <div className="eyebrow mb-3">Shipping Address (South Africa)</div>
                <div className="space-y-3">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={addressForm.fullName}
                    onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                    className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Street Address (e.g. 142 Jan Smuts Ave)"
                    value={addressForm.street}
                    onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                    className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Suburb (optional)"
                      value={addressForm.suburb}
                      onChange={(e) => setAddressForm({ ...addressForm, suburb: e.target.value })}
                      className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                    />
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                      className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={addressForm.province}
                      onChange={(e) => setAddressForm({ ...addressForm, province: e.target.value })}
                      className="w-full border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/30"
                    >
                      {[
                        "Gauteng",
                        "Western Cape",
                        "KwaZulu-Natal",
                        "Eastern Cape",
                        "Free State",
                        "Mpumalanga",
                        "Limpopo",
                        "North West",
                        "Northern Cape",
                      ].map((p) => (
                        <option key={p} value={p} className="bg-background text-foreground">
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Postal Code"
                      value={addressForm.postalCode}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, postalCode: e.target.value })
                      }
                      className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                    />
                  </div>
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Phone (for delivery SMS)"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    className="w-full border-b border-border bg-transparent py-1.5 text-sm outline-none focus:border-foreground"
                  />
                </div>
              </div>

              {/* Payment Method Selection */}
              <div>
                <div className="eyebrow mb-3">Payment Method</div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: "card", label: "Credit / Debit Card", icon: CreditCard },
                    { id: "yoco", label: "Yoco Instant", icon: ShieldCheck },
                    { id: "payfast", label: "PayFast EFT / Card", icon: Building2 },
                    { id: "eft", label: "Instant Bank Transfer", icon: Truck },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id as typeof paymentMethod)}
                        className={`flex items-center gap-2.5 p-3 border text-left text-xs uppercase tracking-wider ${
                          paymentMethod === m.id
                            ? "border-foreground bg-foreground text-background"
                            : "border-border"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {formErr && <div className="text-xs text-destructive">{formErr}</div>}

              <div className="border-t border-border pt-4">
                <div className="flex justify-between text-base font-medium mb-4">
                  <span>Total Due</span>
                  <span>{formatZAR(total)}</span>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-foreground py-4 text-[11px] tracking-[0.2em] uppercase text-background disabled:opacity-50"
                >
                  {isSubmitting ? "Processing Payment…" : `Pay ${formatZAR(total)} & Confirm Order`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
