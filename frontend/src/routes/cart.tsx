import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useCart } from "@/lib/cart-store";
import { useAuth } from "@/lib/auth-store";
import { useOrders, type Order, type PaymentMethod } from "@/lib/orders-store";
import { formatZAR } from "@/lib/mock-data";
import { calculateOrderTotals, validateCouponCode } from "@shared/constants/pricing";
import type { PayFastCheckoutData } from "@backend/payments/payfast";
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
  ShoppingBag,
  Banknote,
  ExternalLink,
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
  const { user, getAuthHeaders } = useAuth();
  const { createOrder, markOrderPaid, markOrderPaymentFailed, orders } = useOrders();
  const navigate = useNavigate();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [payFastData, setPayFastData] = useState<PayFastCheckoutData | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string>("");
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponErr, setCouponErr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("payfast");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handledReturnRef = useRef<string | null>(null);

  // Verify PayFast return against authoritative server status (never trust query params alone)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const payment = urlParams.get("payment");
      const orderId = urlParams.get("orderId");

      if (payment === "success" && orderId && handledReturnRef.current !== orderId) {
        handledReturnRef.current = orderId;
        const matched = orders.find((o) => o.id === orderId);
        void fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
          headers: { Accept: "application/json", ...getAuthHeaders() },
        })
          .then(async (res) => {
            if (!res.ok) {
              setPaymentNotice(
                "Returned from PayFast. Your payment is awaiting server webhook confirmation.",
              );
              return;
            }
            const data = (await res.json().catch(() => ({}))) as {
              paymentStatus?: string;
              status?: string;
            };
            if (data.paymentStatus === "paid") {
              await markOrderPaid(orderId);
              setPaymentNotice(
                "Payment verified by server webhook! Your order is confirmed.",
              );
              if (matched) {
                setPlacedOrder({ ...matched, paymentStatus: "paid", status: "confirmed" });
              }
            } else {
              setPaymentNotice(
                "Payment submitted at gateway. Confirmation will complete once PayFast ITN verifies.",
              );
              if (matched) setPlacedOrder(matched);
            }
          })
          .catch(() => {
            setPaymentNotice(
              "Returned from PayFast. Order status will update automatically once server ITN completes.",
            );
          });
      } else if (payment === "cancelled" && handledReturnRef.current !== `cancelled:${orderId || ""}`) {
        handledReturnRef.current = `cancelled:${orderId || ""}`;
        if (orderId) {
          void markOrderPaymentFailed(orderId, "Cancelled at PayFast gateway");
        }
        setPaymentNotice(
          "Payment was cancelled at the PayFast gateway. Reserved stock has been released and you can retry checkout anytime.",
        );
      }
    } catch {
      // Ignore malformed return query parameters
    }
  }, [getAuthHeaders, markOrderPaid, markOrderPaymentFailed, orders]);

  // Address state
  const defaultAddress = user?.addresses[0];
  const [addressForm, setAddressForm] = useState({
    fullName: defaultAddress?.fullName || (user ? `${user.firstName} ${user.lastName}`.trim() : ""),
    street: defaultAddress?.street || defaultAddress?.line1 || "",
    suburb: defaultAddress?.suburb || "",
    city: defaultAddress?.city || "",
    province: defaultAddress?.province || "Gauteng",
    postalCode: defaultAddress?.postalCode || "",
    phone: defaultAddress?.phone || user?.phone || "",
  });
  const [emailInput, setEmailInput] = useState(user?.email || "");
  const [formErr, setFormErr] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  const totals = calculateOrderTotals(subtotal, appliedCoupon || undefined);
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
    const validation = validateCouponCode(subtotal, couponCode);
    if (validation.valid && validation.normalizedCode) {
      setAppliedCoupon(validation.normalizedCode);
      setCouponApplied(true);
      setCouponMessage(validation.description || "Discount applied!");
      setCouponErr("");
    } else {
      setAppliedCoupon(null);
      setCouponApplied(false);
      setCouponMessage("");
      setCouponErr(validation.error || "Invalid coupon code.");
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
      setFormErr("Please provide a valid email address for your order confirmation.");
      return;
    }

    if (paymentMethod === "cod" && total > 15000) {
      setFormErr("Cash on Delivery is limited to orders up to R15,000 for courier transit safety. Please choose an instant payment method for larger orders.");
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
      couponCode: appliedCoupon || undefined,
    });

    setIsSubmitting(false);

    if (res.ok) {
      clear();
      setCheckoutOpen(false);
      setPlacedOrder(res.order);

      // If online card / PayFast / Yoco gateway selected, initiate authoritative server checkout session
      if (paymentMethod === "yoco") {
        try {
          const resp = await fetch("/api/payments/yoco/checkout", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify({ orderId: res.order.id }),
          });
          if (resp.ok) {
            const yocoRes = (await resp.json()) as { redirectUrl?: string };
            if (yocoRes.redirectUrl) {
              window.location.href = yocoRes.redirectUrl;
              return;
            }
          } else {
            const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
            setPaymentNotice(
              errJson.error || "Yoco checkout initialization is unavailable for this order.",
            );
          }
        } catch (err) {
          console.warn("Yoco checkout initialization error:", err);
        }
      } else if (paymentMethod === "payfast" || paymentMethod === "card") {
        try {
          const resp = await fetch("/api/payments/payfast/checkout", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify({ orderId: res.order.id }),
          });
          if (resp.ok) {
            setPayFastData((await resp.json()) as PayFastCheckoutData);
          } else {
            const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
            setPaymentNotice(
              errJson.error || "Payment gateway initialization is unavailable for this order.",
            );
          }
        } catch (err) {
          console.warn("PayFast server checkout initialization error:", err);
        }
      }
    } else {
      setFormErr(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-[1440px] px-6 py-12 md:px-10">
        {paymentNotice && (
          <div className="mb-8 border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{paymentNotice}</span>
            </div>
            <button
              onClick={() => setPaymentNotice("")}
              className="text-muted-foreground hover:text-foreground text-xs uppercase tracking-widest ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="eyebrow mb-3">Checkout</div>
        <h1 className="font-display text-5xl md:text-6xl mb-12">
          Your bag{" "}
          {count > 0 && (
            <span className="text-muted-foreground text-4xl md:text-5xl">({count})</span>
          )}
        </h1>

        {placedOrder ? (
          <div className="border border-border p-8 md:p-12 max-w-3xl mx-auto my-8 bg-card shadow-sm">
            <div className="flex items-center gap-3 text-primary mb-4">
              <CheckCircle2 className="h-8 w-8" />
              <div className="eyebrow text-primary">Order Confirmed</div>
            </div>
            <h2 className="font-display text-4xl md:text-5xl">Thank you for your purchase.</h2>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              Your order has been officially recorded with FrashionCart S.A. A detailed
              confirmation receipt has been dispatched to{" "}
              <strong className="text-foreground break-all">{placedOrder.customerEmail}</strong>, and
              the independent designer ateliers have received fulfillment notifications.
            </p>

            {/* PayFast Gateway Hand-off if paying online */}
            {payFastData && placedOrder.paymentStatus !== "paid" && (
              <div className="mt-8 border border-primary/20 bg-primary/5 p-6 space-y-4">
                <div className="flex items-center gap-2 text-primary font-medium text-sm">
                  <Building2 className="h-5 w-5" /> PayFast Payment Gateway (South Africa)
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Complete your secure payment of{" "}
                  <strong className="text-foreground">{formatZAR(placedOrder.totalAmount)}</strong>{" "}
                  via PayFast. Supported rails: Visa, Mastercard 3D Secure, Capitec Pay, Instant
                  EFT, Zapper, and Masterpass.
                </p>
                <form action={payFastData.actionUrl} method="POST">
                  {Object.entries(payFastData.fields).map(([k, v]) => (
                    <input key={k} type="hidden" name={k} value={v} />
                  ))}
                  <button
                    type="submit"
                    className="btn-primary w-full justify-center py-3.5 text-xs tracking-widest uppercase flex items-center gap-2"
                  >
                    Proceed to PayFast Gateway ({formatZAR(placedOrder.totalAmount)}){" "}
                    <ExternalLink className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}

            {/* Cash on Delivery Notice */}
            {placedOrder.paymentMethod === "cod" && (
              <div className="mt-8 border border-amber-500/20 bg-amber-500/5 p-5 space-y-2">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium text-sm">
                  <Banknote className="h-5 w-5" /> Cash on Delivery (COD) Registered
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Our couriers will deliver to {placedOrder.shippingAddress.street},{" "}
                  {placedOrder.shippingAddress.city}. Please have exact cash or card swipe
                  ready upon package delivery ({formatZAR(placedOrder.totalAmount)}).
                </p>
              </div>
            )}

            <div className="mt-8 border-t border-b border-border py-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Reference</span>
                <span className="font-mono font-medium">{placedOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method</span>
                <span className="font-medium">
                  {placedOrder.paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : placedOrder.paymentMethod === "payfast"
                      ? "PayFast Gateway (Cards & Instant EFT)"
                      : placedOrder.paymentMethod.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Status</span>
                <span
                  className={`font-medium ${
                    placedOrder.paymentStatus === "paid"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {placedOrder.paymentStatus === "paid"
                    ? "Paid & Verified"
                    : placedOrder.paymentMethod === "cod"
                      ? "Pending Courier Settlement"
                      : "Awaiting Payment"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Destination</span>
                <span>
                  {placedOrder.shippingAddress.street}, {placedOrder.shippingAddress.city}
                </span>
              </div>
              <div className="flex justify-between font-medium text-base pt-3 border-t border-border">
                <span>
                  {placedOrder.paymentMethod === "cod"
                    ? "Amount Due on Delivery"
                    : "Total Order Amount"}
                </span>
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
                  <div key={brand} className="border border-border p-4 bg-secondary/20">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-medium text-sm text-primary">{brand}</span>
                      <span className="badge badge-muted">Est. Delivery: 3–5 Days</span>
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
              <Link to="/account/orders" className="btn-primary">
                Track in Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/shop" className="btn-outline">
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : detailed.length === 0 ? (
          <div className="border border-border bg-secondary/30 py-24 text-center">
            <div className="mx-auto mb-5 h-14 w-14 rounded-full bg-secondary grid place-items-center text-muted-foreground">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl mb-3">Your bag is empty.</h2>
            <p className="text-sm text-muted-foreground mb-8">
              Add pieces to your bag to check out.
            </p>
            <Link to="/shop" className="btn-primary inline-flex justify-center">
              Discover pieces
            </Link>
          </div>
        ) : (
          <div className="grid gap-12 lg:grid-cols-3">
            <div className="lg:col-span-2 divide-y divide-border border-y border-border">
              {detailed.map(({ lineId, product, qty, size, color, unitPrice }) => (
                <div key={lineId} className="flex gap-5 py-6">
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    className="block w-24 md:w-32 shrink-0 bg-muted overflow-hidden relative group"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover aspect-[3/4] transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          to="/brand/$slug"
                          params={{ slug: product.brandSlug }}
                          className="eyebrow mb-1 text-primary hover:text-primary/70 transition-colors"
                        >
                          {product.brand}
                        </Link>
                        <Link
                          to="/product/$id"
                          params={{ id: product.id }}
                          className="text-sm truncate font-medium hover:text-primary transition-colors block"
                        >
                          {product.name}
                        </Link>
                        <div className="mt-1.5 text-xs text-muted-foreground">
                          {size ? (
                            `Size ${size}`
                          ) : product.sizes.length > 1 ? (
                            <span className="text-destructive font-medium flex items-center gap-1">
                              Select a size{" "}
                              <span className="w-1.5 h-1.5 bg-destructive rounded-full" />
                            </span>
                          ) : (
                            "One size"
                          )}
                          {color && ` · ${color}`}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              product.stock > 5 ? "bg-green-500" : "bg-amber-500"
                            }`}
                          />
                          {product.stock > 5 ? "In stock" : `Only ${product.stock} left`}
                        </div>
                      </div>
                      <button
                        onClick={() => remove(lineId)}
                        aria-label="Remove from bag"
                        className="text-muted-foreground hover:text-foreground transition-colors p-1"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center border border-border bg-background">
                          <button
                            onClick={() => setQty(lineId, qty - 1)}
                            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium" aria-live="polite">
                            {qty}
                          </span>
                          <button
                            onClick={() => setQty(lineId, qty + 1)}
                            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          onClick={() => moveToSaved(lineId)}
                          className="text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Bookmark className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                      <div className="text-sm font-medium">{formatZAR(unitPrice * qty)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:pl-8">
              <div className="border border-border p-6 md:p-8 sticky top-24 bg-card">
                <div className="eyebrow mb-5">Order summary</div>
                <div className="space-y-3.5 text-sm">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4">
                    <span className="text-muted-foreground min-w-0">Subtotal</span>
                    <span className="whitespace-nowrap font-medium text-right">
                      {formatZAR(subtotal)}
                    </span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4">
                    <span className="text-muted-foreground min-w-0">Shipping</span>
                    <span className="whitespace-nowrap font-medium text-right">
                      {shipping === 0 ? "Complimentary" : formatZAR(shipping)}
                    </span>
                  </div>
                  {couponApplied && discount > 0 && (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 text-primary">
                      <span className="min-w-0">Promo Discount ({appliedCoupon})</span>
                      <span className="whitespace-nowrap font-medium text-right">
                        −{formatZAR(discount)}
                      </span>
                    </div>
                  )}
                  <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-t border-border pt-5 text-lg font-medium">
                    <span className="min-w-0">Total</span>
                    <span className="whitespace-nowrap text-right">{formatZAR(total)}</span>
                  </div>
                </div>

                <form onSubmit={handleApplyCoupon} className="mt-8">
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor="promo-code">
                      Promo Code
                    </label>
                    <input
                      id="promo-code"
                      type="text"
                      placeholder="Promo code (e.g. WELCOME10)"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="field-input py-2 flex-1"
                    />
                    <button type="submit" className="btn-outline px-4 py-2">
                      Apply
                    </button>
                  </div>
                  {couponErr && <div className="text-xs text-destructive mt-2">{couponErr}</div>}
                  {couponApplied && (
                    <div className="text-xs text-primary mt-2 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> {couponMessage || "Discount applied!"}
                    </div>
                  )}
                </form>

                <button
                  disabled={hasMissingSize}
                  onClick={() => setCheckoutOpen(true)}
                  className="btn-primary mt-8 w-full justify-center py-4"
                >
                  {hasMissingSize ? "Select sizes to checkout" : "Proceed to Checkout"}
                </button>
                <div className="mt-6 flex flex-col gap-3 text-[10px] uppercase tracking-widest text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" /> Multi-vendor buyer protection
                  </div>
                  <div className="flex items-center gap-2">
                    <Truck className="h-3.5 w-3.5" /> Standard SA delivery
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {savedDetailed.length > 0 && !placedOrder && (
          <section className="mt-24 pt-12 border-t border-border">
            <div className="eyebrow mb-3">For later</div>
            <h2 className="font-display text-3xl md:text-4xl mb-8">Saved items</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {savedDetailed.map(({ lineId, product, size, color, unitPrice }) => (
                <div key={lineId} className="flex gap-4 border border-border p-4 bg-background">
                  <Link
                    to="/product/$id"
                    params={{ id: product.id }}
                    className="block w-24 shrink-0 bg-muted overflow-hidden group"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover aspect-[3/4] transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="eyebrow text-primary">{product.brand}</div>
                    <div className="text-sm truncate font-medium mt-1">{product.name}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {size ? `Size ${size}` : ""} {color ? `· ${color}` : ""}
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div className="text-sm font-medium">{formatZAR(unitPrice)}</div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => moveToCart(lineId)}
                          className="btn-outline px-3 py-1.5 text-[9px]"
                        >
                          <RefreshCw className="h-3 w-3" /> Move to bag
                        </button>
                        <button
                          onClick={() => removeSaved(lineId)}
                          aria-label="Remove"
                          className="p-1.5 text-muted-foreground hover:text-foreground transition-colors border border-transparent hover:border-border rounded-sm"
                        >
                          <X className="h-4 w-4" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-surface-inverse/65 backdrop-blur-sm"
            onClick={() => setCheckoutOpen(false)}
          />
          <div className="modal-panel bg-background border border-border w-full max-w-2xl max-h-[90vh] flex flex-col relative shadow-2xl">
            <div className="flex justify-between items-center border-b border-border px-6 py-5 md:px-8 shrink-0">
              <div>
                <div className="eyebrow text-primary mb-1">Checkout</div>
                <h2 className="font-display text-3xl">Complete your order.</h2>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="p-2 border border-border rounded-sm text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              id="checkout-form"
              onSubmit={handlePlaceOrder}
              className="flex-1 overflow-y-auto px-6 py-6 md:px-8 space-y-8"
            >
              {/* Order breakdown by seller */}
              <div className="border border-border p-5 bg-secondary/30">
                <div className="eyebrow mb-4">
                  Order Breakdown ({Object.keys(itemsByBrand).length} Brands)
                </div>
                {Object.entries(itemsByBrand).map(([brandName, lines]) => (
                  <div
                    key={brandName}
                    className="py-3 border-b border-border last:border-0 last:pb-0"
                  >
                    <div className="text-[10px] font-medium uppercase tracking-widest text-primary mb-2">
                      {brandName}
                    </div>
                    <div className="space-y-1.5">
                      {lines.map((l) => (
                        <div
                          key={l.lineId}
                          className="flex justify-between text-xs text-muted-foreground"
                        >
                          <span>
                            {l.product.name} ({l.size || "One Size"}) × {l.qty}
                          </span>
                          <span>{formatZAR(l.unitPrice * l.qty)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Customer Contact */}
              {!user && (
                <div>
                  <div className="eyebrow mb-3">Contact information</div>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Email address for order confirmation"
                    className="field-input"
                  />
                </div>
              )}

              {/* Shipping Address */}
              <div>
                <div className="eyebrow mb-4">Shipping Address</div>
                <div className="grid gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={addressForm.fullName}
                    onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                    className="field-input"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Street Address (e.g. 142 Jan Smuts Ave)"
                    value={addressForm.street}
                    onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                    className="field-input"
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="Suburb (optional)"
                      value={addressForm.suburb}
                      onChange={(e) => setAddressForm({ ...addressForm, suburb: e.target.value })}
                      className="field-input"
                    />
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                      className="field-input"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4 items-end">
                    <div className="relative">
                      <select
                        value={addressForm.province}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, province: e.target.value })
                        }
                        className="w-full border-b border-border bg-transparent py-2.5 text-sm outline-none transition-colors focus:border-primary text-foreground cursor-pointer appearance-none pr-8"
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
                          <option key={p} value={p} className="bg-background">
                            {p}
                          </option>
                        ))}
                      </select>
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground pb-1">
                        <svg
                          width="10"
                          height="6"
                          viewBox="0 0 10 6"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M1 1L5 5L9 1"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Postal Code"
                      value={addressForm.postalCode}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, postalCode: e.target.value })
                      }
                      className="field-input"
                    />
                  </div>
                  <input
                    type="tel"
                    required
                    placeholder="Mobile phone"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    className="field-input"
                  />
                </div>
              </div>

              {/* Payment Method Selection */}
              <div>
                <div className="eyebrow mb-4">Payment Method</div>
                <p className="mb-4 text-xs leading-5 text-muted-foreground">
                  Select your preferred settlement method. All marketplace pricing is in South African Rand (ZAR · R).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: "payfast" as const,
                      label: "PayFast Gateway",
                      desc: "Cards, Instant EFT, Zapper & Masterpass",
                      icon: Building2,
                    },
                    {
                      id: "card" as const,
                      label: "Credit & Debit Card",
                      desc: "Visa & Mastercard 3D Secure",
                      icon: CreditCard,
                    },
                    {
                      id: "yoco" as const,
                      label: "Instant EFT",
                      desc: "Capitec Pay, Ozow & bank rail",
                      icon: ShieldCheck,
                    },
                    {
                      id: "eft" as const,
                      label: "Bank Transfer",
                      desc: "Direct electronic funds transfer",
                      icon: Truck,
                    },
                    {
                      id: "cod" as const,
                      label: "Cash on Delivery",
                      desc: "Pay when courier delivers your order",
                      icon: Banknote,
                    },
                  ].map((m) => {
                    const Icon = m.icon;
                    const isSelected = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex flex-col items-start gap-2.5 p-4 border text-left transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 text-primary shadow-xs ring-1 ring-primary/30"
                            : "border-border text-foreground hover:border-foreground/40 bg-card"
                        }`}
                        aria-pressed={isSelected}
                      >
                        <div className="flex items-center justify-between w-full">
                          <Icon className="h-5 w-5 shrink-0" />
                          {isSelected && (
                            <span className="h-2 w-2 rounded-full bg-primary" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-wider font-semibold">
                            {m.label}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 normal-case">
                            {m.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "cod" && (
                  <div className="mt-4 border border-amber-500/30 bg-amber-500/10 p-4 text-xs space-y-1.5 rounded-none">
                    <div className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <Banknote className="h-4 w-4 shrink-0" /> Cash on Delivery Available Across South Africa
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      Pay the courier with cash or debit/credit card swipe when your package arrives at your door. Your order will be confirmed immediately; payment will be verified upon delivery. (Maximum R15,000 per order).
                    </p>
                  </div>
                )}
              </div>

              {formErr && (
                <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 p-3">
                  {formErr}
                </div>
              )}
            </form>

            <div className="border-t border-border px-6 py-5 md:px-8 bg-secondary/10 shrink-0">
              <div className="flex justify-between items-end mb-4">
                <span className="text-sm text-muted-foreground uppercase tracking-widest">
                  Order total
                </span>
                <span className="text-xl font-medium">{formatZAR(total)}</span>
              </div>

              <button
                type="submit"
                form="checkout-form"
                disabled={isSubmitting}
                className="btn-primary w-full justify-center py-4"
              >
                {isSubmitting ? "Securing your order…" : "Confirm & Place Order"}
              </button>

              <p className="mt-3 text-center text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                By completing your order, you agree to our{" "}
                <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">
                  Terms
                </Link>{" "}
                &{" "}
                <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
                  Privacy Policy
                </Link>
              </p>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
