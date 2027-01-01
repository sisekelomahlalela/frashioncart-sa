import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { calculateOrderTotals } from "@shared/constants/pricing";
import { useOptionalEmailCentre } from "@/lib/email-store";
import { useAuth, type Address } from "@/lib/auth-store";
import { LEGACY_MOCK_PRODUCT_IDS, LEGACY_MOCK_NAMES } from "@/lib/clean-slate";
import type { CartLine } from "@/lib/cart-store";
import type { Product } from "@/lib/mock-data";
import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";
import p6 from "@/assets/p6.jpg";
import {
  fetchRemoteOrders,
  insertRemoteOrder,
  updateRemoteOrderItemStatus,
  updateRemoteOrderStatus,
} from "./supabase/service";

export type OrderStatus =
  "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";

export type PaymentStatus = "pending" | "authorized" | "paid" | "failed" | "refunded";

export type OrderItem = {
  id: string;
  orderId: string;
  sellerId: string;
  brandName: string;
  brandSlug: string;
  productId: string;
  productName: string;
  productImage: string;
  size?: string;
  color?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  commissionRate: number; // Default 10%
  commissionAmount: number; // lineTotal * (commissionRate / 100)
  sellerEarning: number; // lineTotal - commissionAmount
  status: OrderStatus;
  carrier?: string;
  trackingNumber?: string;
  shippedAt?: string;
  deliveredAt?: string;
};

export type PaymentMethod = "card" | "eft" | "yoco" | "payfast" | "cod";

export type Order = {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: Address;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  notes?: string;
  placedAt: string;
  items: OrderItem[];
};

type CreateOrderInput = {
  customerId: string;
  customerName: string;
  customerEmail: string;
  cartLines: CartLine[];
  shippingAddress: Address;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  notes?: string;
};

type OrdersContextType = {
  orders: Order[];
  createOrder: (
    input: CreateOrderInput,
  ) => Promise<{ ok: true; order: Order } | { ok: false; error: string }>;
  updateOrderItemStatus: (
    orderId: string,
    itemId: string,
    status: OrderStatus,
    tracking?: { carrier?: string; trackingNumber?: string },
  ) => Promise<void>;
  cancelOrder: (
    orderId: string,
    reason?: string,
    cancelledBy?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  markCodPaymentCollected: (orderId: string, receiptNumber?: string) => Promise<void>;
  markOrderPaid: (orderId: string, pfPaymentId?: string) => Promise<void>;
  markOrderPaymentFailed: (orderId: string, reason?: string) => Promise<void>;
  reconcileRefund: (orderId: string, itemId?: string, reason?: string) => Promise<void>;
  getOrdersByCustomer: (customerId: string) => Order[];
  getOrdersBySeller: (sellerOwnerId: string, brandName?: string | null) => Order[];
  getSellerMetrics: (
    sellerOwnerId: string,
    brandName?: string | null,
  ) => {
    grossSales: number;
    platformCommission: number;
    netEarnings: number;
    totalOrders: number;
    pendingCount: number;
  };
  getAdminMetrics: () => {
    gmv: number;
    platformRevenue: number;
    totalOrders: number;
    totalPayouts: number;
  };
};

const OrdersContext = createContext<OrdersContextType | null>(null);
const ORDERS_STORAGE_KEY = "frashioncart.orders";

import { useOptionalProducts } from "@/lib/products-store";

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const { user, getAuthHeaders } = useAuth();
  const productsCtx = useOptionalProducts();
  const decrementStock = productsCtx?.decrementStock ?? (() => {});
  const incrementStock = productsCtx?.incrementStock ?? (() => {});
  const emailCentre = useOptionalEmailCentre();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(ORDERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Order[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (o) =>
                o &&
                !o.id.startsWith("ord_seed_") &&
                !o.id.startsWith("ord-seed-") &&
                !o.orderNumber?.includes("1F5A4D3E") &&
                o.customerId !== "cust_seed_3" &&
                o.customerId !== "cust_seed_1" &&
                o.customerId !== "cust-thandeka" &&
                o.customerId !== "cust-lerato" &&
                o.customerName !== "Lerato Molefe" &&
                !o.items?.every((item) =>
                  LEGACY_MOCK_NAMES.has((item.productName || "").toLowerCase()) ||
                  LEGACY_MOCK_PRODUCT_IDS.has(String(item.productId))
                ),
            )
          : [];
        setOrders(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setOrders([]);
      }
    } catch {
      setOrders([]);
    }

    // Connect to backend API and Supabase when configured
    const syncRemoteOrders = () => {
      if (!user?.id) return;
      void fetch("/api/orders", { headers: { Accept: "application/json", ...getAuthHeaders() } })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            orders?: Order[];
          };
          if (!data.ok || !Array.isArray(data.orders)) return;
          setOrders(data.orders);
          try {
            localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(data.orders));
          } catch {}
        })
        .catch(() => undefined);
    };

    syncRemoteOrders();

    void fetchRemoteOrders().then((remote) => {
      if (remote && remote.length > 0) {
        const cleanRemote = remote.filter(
          (o) =>
            o &&
            !o.id.startsWith("ord_seed_") &&
            !o.id.startsWith("ord-seed-") &&
            !o.items?.every((item) =>
              LEGACY_MOCK_NAMES.has((item.productName || "").toLowerCase()) ||
              LEGACY_MOCK_PRODUCT_IDS.has(String(item.productId))
            ),
        );
        setOrders((prev) => {
          const map = new Map<string, Order>();
          for (const o of cleanRemote) {
            map.set(o.id, o);
          }
          for (const o of prev) {
            if (!map.has(o.id)) map.set(o.id, o);
          }
          const merged = Array.from(map.values());
          try {
            localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    const handleSync = () => syncRemoteOrders();
    window.addEventListener("frashioncart.governance-updated", handleSync);
    window.addEventListener("frashioncart.storefront-deleted", handleSync);
    return () => {
      window.removeEventListener("frashioncart.governance-updated", handleSync);
      window.removeEventListener("frashioncart.storefront-deleted", handleSync);
    };
  }, [getAuthHeaders, user?.id, user?.role]);

  const persist = (next: Order[]) => {
    setOrders(next);
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Keep state in memory if storage fails
    }
  };

  const createOrder: OrdersContextType["createOrder"] = async (input) => {
    if (!input.cartLines.length) {
      return { ok: false, error: "Your bag is empty." };
    }

    for (const line of input.cartLines) {
      if (line.qty <= 0) {
        return { ok: false, error: `Invalid quantity for ${line.product.name}.` };
      }
      if (line.product.stock !== undefined && line.qty > line.product.stock) {
        return {
          ok: false,
          error: `Insufficient stock for ${line.product.name}. (Available: ${line.product.stock}, requested: ${line.qty})`,
        };
      }
    }

    const subtotal = input.cartLines.reduce((s, line) => {
      const authPrice = line.product.discountPct
        ? Math.round(line.product.price * (1 - line.product.discountPct / 100))
        : line.product.price;
      return s + authPrice * line.qty;
    }, 0);
    const totals = calculateOrderTotals(subtotal, input.couponCode);
    const isCod = input.paymentMethod === "cod";
    if (isCod && totals.totalAmount > 15000) {
      return {
        ok: false,
        error: "Cash on Delivery is capped at R15,000. Please use PayFast, Card, or EFT.",
      };
    }

    let shippingFee = totals.shippingFee;
    let discountAmount = totals.discountAmount;
    let totalAmount = totals.totalAmount;

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
    let orderNumber = `FC-${dateStr}-${randomHex}`;
    let orderId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    let serverOrder: Order | undefined;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          customerEmail: input.customerEmail,
          customerName: input.customerName,
          items: input.cartLines.map((line) => ({
            productId: line.product.id,
            quantity: line.qty,
            size: line.size,
            color: line.color,
          })),
          shippingAddress: input.shippingAddress,
          paymentMethod: input.paymentMethod,
          couponCode: input.couponCode,
          notes: input.notes,
        }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { order?: Order };
        if (data.order?.id) {
          serverOrder = data.order;
          orderId = data.order.id;
          orderNumber = data.order.orderNumber;
          shippingFee = data.order.shippingFee;
          discountAmount = data.order.discountAmount;
          totalAmount = data.order.totalAmount;
        }
      } else if ([400, 403, 409].includes(res.status)) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (errData.error) {
          return { ok: false, error: errData.error };
        }
      }
    } catch {
      // Offline / SSR fallback continues cleanly with local order creation
    }

    const orderItems: OrderItem[] = serverOrder
      ? serverOrder.items
      : input.cartLines.map((line, idx) => {
          const authPrice = line.product.discountPct
            ? Math.round(line.product.price * (1 - line.product.discountPct / 100))
            : line.product.price;
          const lineTotal = authPrice * line.qty;
          const commissionRate = 10; // 10% marketplace commission rule
          const commissionAmount = Math.round(lineTotal * 0.1 * 100) / 100;
          const sellerEarning = Math.round((lineTotal - commissionAmount) * 100) / 100;

          return {
            id: `item_${orderId}_${idx + 1}`,
            orderId,
            sellerId:
              (line.product as Product & { ownerId?: string }).ownerId ||
              line.product.brandSlug ||
              "brand_fc",
            brandName: line.product.brand,
            brandSlug: line.product.brandSlug,
            productId: line.product.id,
            productName: line.product.name,
            productImage: line.product.image,
            size: line.size,
            color: line.color,
            unitPrice: authPrice,
            quantity: line.qty,
            lineTotal,
            commissionRate,
            commissionAmount,
            sellerEarning,
            status: isCod ? "confirmed" : "pending",
          };
        });

    const newOrder: Order = serverOrder || {
      id: orderId,
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      shippingAddress: input.shippingAddress,
      paymentMethod: input.paymentMethod,
      paymentStatus: "pending",
      status: isCod ? "confirmed" : "pending",
      subtotal,
      shippingFee,
      discountAmount,
      totalAmount,
      notes: input.notes,
      placedAt: new Date().toISOString(),
      items: orderItems,
    };

    const nextOrders = [newOrder, ...orders];
    persist(nextOrders);
    void insertRemoteOrder(newOrder);

    // Decrement stock in catalog for ordered items
    for (const line of input.cartLines) {
      decrementStock(line.product.id, line.qty);
    }

    return { ok: true, order: newOrder };
  };

  const markCodPaymentCollected: OrdersContextType["markCodPaymentCollected"] = async (
    orderId,
    receiptNumber,
  ) => {
    try {
      const resp = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/cod-collected`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ receiptNumber }),
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { order?: Order };
        if (data.order) {
          persist(orders.map((o) => (o.id === orderId ? data.order! : o)));
          return;
        }
      } else if (resp.status === 401 || resp.status === 403 || resp.status === 400 || resp.status === 404) {
        return;
      }
    } catch {
      // ignore offline
    }
    let targetOrder: Order | undefined;
    const nextOrders = orders.map((order) => {
      if (order.id !== orderId) return order;
      if (order.paymentMethod !== "cod" || order.paymentStatus === "paid") return order;
      targetOrder = {
        ...order,
        paymentStatus: "paid" as PaymentStatus,
      };
      return targetOrder;
    });
    persist(nextOrders);

    if (targetOrder) {
      void updateRemoteOrderStatus(orderId, {
        status: targetOrder.status,
        paymentStatus: "paid",
      });
    }
  };

  const markOrderPaid: OrdersContextType["markOrderPaid"] = useCallback(
    async (orderId, pfPaymentId) => {
      let targetOrder: Order | undefined;
      setOrders((prev) => {
        const nextOrders = prev.map((order) => {
          if (order.id !== orderId || order.paymentStatus === "paid") return order;
          targetOrder = {
            ...order,
            paymentStatus: "paid" as PaymentStatus,
            status: order.status === "pending" ? ("confirmed" as OrderStatus) : order.status,
            notes: pfPaymentId
              ? `${order.notes ? order.notes + " | " : ""}PayFast Ref: ${pfPaymentId}`
              : order.notes,
            items: order.items.map((item) => ({
              ...item,
              status: item.status === "pending" ? ("confirmed" as OrderStatus) : item.status,
            })),
          };
          return targetOrder;
        });

        if (targetOrder) {
          try {
            localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(nextOrders));
          } catch (e) {
            console.error("Failed to persist orders", e);
          }
        }
        return targetOrder ? nextOrders : prev;
      });

      if (targetOrder) {
        void updateRemoteOrderStatus(orderId, {
          status: targetOrder.status,
          paymentStatus: "paid",
          notes: targetOrder.notes,
        });
        for (const item of targetOrder.items) {
          void updateRemoteOrderItemStatus(orderId, item.id, item.status);
        }

        if (emailCentre) {
          void emailCentre.sendTransactionalEmail({
            templateId: "payment_success",
            to: targetOrder.customerEmail,
            toName: targetOrder.customerName,
            variables: {
              customerName: targetOrder.customerName,
              orderNumber: targetOrder.orderNumber,
              amount: `R${targetOrder.totalAmount.toLocaleString()}`,
              paymentMethod: targetOrder.paymentMethod.toUpperCase(),
              paymentReference: pfPaymentId || `PF_${Date.now()}`,
              timestamp: new Date().toLocaleString("en-ZA"),
            },
          });
        }
      }
    },
    [emailCentre],
  );

  const updateOrderItemStatus: OrdersContextType["updateOrderItemStatus"] = async (
    orderId,
    itemId,
    status,
    tracking,
  ) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;

    // Strict status consistency enforcement:
    // 1. Cancelled or refunded orders cannot have items transitioned
    if (targetOrder.status === "cancelled" || targetOrder.status === "refunded") {
      console.warn(`Order #${targetOrder.orderNumber} is ${targetOrder.status}; status changes are prohibited.`);
      return;
    }

    // 2. Unpaid online orders cannot be shipped or marked delivered
    if (
      (status === "shipped" || status === "delivered") &&
      targetOrder.paymentMethod !== "cod" &&
      targetOrder.paymentStatus !== "paid"
    ) {
      console.warn(
        `Order #${targetOrder.orderNumber} cannot transition to ${status} until payment is confirmed.`,
      );
      return;
    }

    // 3. A delivered order cannot be marked cancelled (must use returns)
    if (targetOrder.status === "delivered" && status === "cancelled") {
      console.warn(`Delivered order #${targetOrder.orderNumber} cannot be marked cancelled.`);
      return;
    }

    const targetItem = targetOrder.items.find((i) => i.id === itemId);
    if (!targetItem) return;

    if (targetItem.status === "delivered" && status === "cancelled") {
      console.warn("Delivered item cannot be cancelled. Use return flow instead.");
      return;
    }

    if (targetItem.status === "cancelled" && status === "delivered") {
      console.warn("Cancelled item cannot be marked as delivered.");
      return;
    }

    let shippedOrder: Order | undefined;
    const nextOrders = orders.map((order) => {
      if (order.id !== orderId) return order;

      const updatedItems = order.items.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          status,
          ...(tracking?.carrier ? { carrier: tracking.carrier } : {}),
          ...(tracking?.trackingNumber ? { trackingNumber: tracking.trackingNumber } : {}),
          ...(status === "shipped" ? { shippedAt: new Date().toISOString() } : {}),
          ...(status === "delivered" ? { deliveredAt: new Date().toISOString() } : {}),
        };
      });

      // Compute composite order status with strict mutual exclusivity
      const allStatuses = updatedItems.map((i) => i.status);
      let compositeStatus: OrderStatus = order.status;

      if (allStatuses.every((s) => s === "cancelled")) {
        compositeStatus = "cancelled";
      } else {
        const nonCancelled = updatedItems.filter((i) => i.status !== "cancelled");
        if (nonCancelled.length > 0 && nonCancelled.every((i) => i.status === "delivered")) {
          compositeStatus = "delivered";
        } else if (nonCancelled.some((i) => i.status === "shipped")) {
          compositeStatus = "shipped";
        } else if (nonCancelled.some((i) => i.status === "processing" || i.status === "confirmed")) {
          compositeStatus = "processing";
        }
      }

      // Reconcile payment if all items were cancelled
      let paymentStatus = order.paymentStatus;
      let notes = order.notes;
      if (compositeStatus === "cancelled" && order.status !== "cancelled") {
        if (order.paymentMethod === "cod") {
          paymentStatus = order.paymentStatus === "paid" ? "refunded" : "failed";
          notes = `${notes || ""} | All items cancelled: COD collection revoked.`.trim();
        } else if (order.paymentStatus === "paid") {
          paymentStatus = "refunded";
          notes = `${notes || ""} | All items cancelled: Refund of R${order.totalAmount} reconciled.`.trim();
        } else {
          paymentStatus = "failed";
        }
      }

      const updatedOrder = {
        ...order,
        status: compositeStatus,
        paymentStatus,
        notes,
        items: updatedItems,
      };
      if (status === "shipped") shippedOrder = updatedOrder;
      return updatedOrder;
    });

    persist(nextOrders);
    void updateRemoteOrderItemStatus(orderId, itemId, status, tracking);
    const updatedTarget = nextOrders.find((o) => o.id === orderId);
    if (updatedTarget) {
      void updateRemoteOrderStatus(orderId, {
        status: updatedTarget.status,
        paymentStatus: updatedTarget.paymentStatus,
        notes: updatedTarget.notes,
      });
    }

    if (status === "shipped" && shippedOrder && emailCentre) {
      void emailCentre.sendTransactionalEmail({
        templateId: "order_shipped",
        to: shippedOrder.customerEmail,
        toName: shippedOrder.customerName,
        variables: {
          customerName: shippedOrder.customerName,
          orderNumber: shippedOrder.orderNumber,
          carrier: tracking?.carrier || "The Courier Guy",
          trackingNumber: tracking?.trackingNumber || "CG-ZA-PENDING",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
      });
    }
  };

  const cancelOrder: OrdersContextType["cancelOrder"] = async (orderId, reason, cancelledBy) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    if (!existingOrder) {
      return { ok: false, error: "Order not found." };
    }

    // Mutual exclusivity check: an order cannot be marked as both Delivered and Cancelled
    if (existingOrder.status === "delivered") {
      return {
        ok: false,
        error: "Delivered orders cannot be cancelled. Please initiate a return request instead.",
      };
    }

    if (existingOrder.status === "cancelled") {
      return { ok: false, error: "Order is already cancelled." };
    }

    const isCod = existingOrder.paymentMethod === "cod";
    const wasPaid = existingOrder.paymentStatus === "paid";

    // Payment and money collection reconciliation
    let nextPaymentStatus: PaymentStatus = existingOrder.paymentStatus;
    let reconciliationNote = "";

    if (isCod) {
      if (wasPaid) {
        nextPaymentStatus = "refunded";
        reconciliationNote = `Cancelled: Collected COD cash payment of R${existingOrder.totalAmount.toLocaleString()} reconciled for customer cash refund.`;
      } else {
        nextPaymentStatus = "failed";
        reconciliationNote = `Cancelled: Cash-on-delivery courier collection of R${existingOrder.totalAmount.toLocaleString()} revoked.`;
      }
    } else if (wasPaid) {
      nextPaymentStatus = "refunded";
      reconciliationNote = `Cancelled: Electronic payment of R${existingOrder.totalAmount.toLocaleString()} (${existingOrder.paymentMethod.toUpperCase()}) flagged for gateway refund reversal to customer account.`;
    } else {
      nextPaymentStatus = "failed";
      reconciliationNote = `Cancelled prior to payment clearance.`;
    }

    const cancelReasonNote = reason ? `Reason: ${reason}` : `Cancelled by ${cancelledBy || "user"}`;
    const fullNotes = [existingOrder.notes, reconciliationNote, cancelReasonNote]
      .filter(Boolean)
      .join(" | ");

    let cancelledOrder: Order | undefined;
    const nextOrders = orders.map((o) => {
      if (o.id !== orderId) return o;
      cancelledOrder = {
        ...o,
        status: "cancelled" as OrderStatus,
        paymentStatus: nextPaymentStatus,
        notes: fullNotes,
        items: o.items.map((item) => ({
          ...item,
          status: "cancelled" as OrderStatus,
        })),
      };
      return cancelledOrder;
    });

    persist(nextOrders);

    // Restock items in catalog
    for (const item of existingOrder.items) {
      incrementStock(item.productId, item.quantity);
    }

    // Sync remote DB
    void updateRemoteOrderStatus(orderId, {
      status: "cancelled",
      paymentStatus: nextPaymentStatus,
      notes: fullNotes,
    });
    for (const item of existingOrder.items) {
      void updateRemoteOrderItemStatus(orderId, item.id, "cancelled");
    }

    // Notification
    if (cancelledOrder && emailCentre) {
      void emailCentre.sendTransactionalEmail({
        templateId: "order_confirmation",
        to: cancelledOrder.customerEmail,
        toName: cancelledOrder.customerName,
        variables: {
          customerName: cancelledOrder.customerName,
          orderNumber: cancelledOrder.orderNumber,
          orderDate: new Date(cancelledOrder.placedAt).toLocaleDateString("en-ZA"),
          totalAmount: `R${cancelledOrder.totalAmount.toLocaleString()}`,
          paymentMethod: isCod ? "COD (Cancelled)" : `${cancelledOrder.paymentMethod.toUpperCase()} (Refunded)`,
          shippingAddress: `${cancelledOrder.shippingAddress.street}, ${cancelledOrder.shippingAddress.city}`,
          itemCount: String(cancelledOrder.items.length),
        },
      });
    }

    return { ok: true };
  };

  const markOrderPaymentFailed: OrdersContextType["markOrderPaymentFailed"] = async (
    orderId,
    reason,
  ) => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing || existing.paymentStatus === "paid" || existing.status === "cancelled") return;

    const note = reason || "Payment cancelled or failed at gateway; reserved inventory restored.";
    const nextOrders = orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: "cancelled" as OrderStatus,
            paymentStatus: "failed" as PaymentStatus,
            notes: [o.notes, note].filter(Boolean).join(" | "),
            items: o.items.map((i) => ({ ...i, status: "cancelled" as OrderStatus })),
          }
        : o,
    );
    persist(nextOrders);

    for (const item of existing.items) {
      incrementStock(item.productId, item.quantity);
    }

    void updateRemoteOrderStatus(orderId, {
      status: "cancelled",
      paymentStatus: "failed",
      notes: note,
    });
  };

  const reconcileRefund: OrdersContextType["reconcileRefund"] = async (
    orderId,
    itemId,
    reason,
  ) => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing || existing.status === "refunded") return;

    const refundedItems: OrderItem[] = [];
    const nextOrders = orders.map((o) => {
      if (o.id !== orderId) return o;
      const updatedItems = o.items.map((item) => {
        if (itemId && item.id !== itemId) return item;
        if (item.status !== "refunded") refundedItems.push(item);
        return { ...item, status: "refunded" as OrderStatus };
      });
      const allRefunded = updatedItems.every((i) => i.status === "refunded" || i.status === "cancelled");
      return {
        ...o,
        status: allRefunded ? ("refunded" as OrderStatus) : o.status,
        paymentStatus: "refunded" as PaymentStatus,
        notes: [o.notes, reason || "Refund approved and reconciled by Admin"].filter(Boolean).join(" | "),
        items: updatedItems,
      };
    });

    persist(nextOrders);

    for (const item of refundedItems) {
      incrementStock(item.productId, item.quantity);
      void updateRemoteOrderItemStatus(orderId, item.id, "refunded");
    }

    const updated = nextOrders.find((o) => o.id === orderId);
    if (updated) {
      void updateRemoteOrderStatus(orderId, {
        status: updated.status,
        paymentStatus: "refunded",
        notes: updated.notes,
      });
    }
  };

  const getOrdersByCustomer = (customerId: string) => {
    return orders.filter((o) => o.customerId === customerId);
  };

  const getOrdersBySeller = (sellerOwnerId: string, brandName?: string | null) => {
    return orders.filter((o) =>
      o.items.some(
        (item) =>
          item.sellerId === sellerOwnerId ||
          (brandName && item.brandName.toLowerCase() === brandName.toLowerCase()),
      ),
    );
  };

  const getSellerMetrics = (sellerOwnerId: string, brandName?: string | null) => {
    const sellerOrders = getOrdersBySeller(sellerOwnerId, brandName);
    let grossSales = 0;
    let platformCommission = 0;
    let netEarnings = 0;
    let pendingCount = 0;

    sellerOrders.forEach((order) => {
      // Exclude cancelled and refunded orders from GMV and earnings calculations
      if (order.status === "cancelled" || order.status === "refunded") return;

      order.items.forEach((item) => {
        if (
          item.sellerId === sellerOwnerId ||
          (brandName && item.brandName.toLowerCase() === brandName.toLowerCase())
        ) {
          if (item.status === "cancelled" || item.status === "refunded") return;

          grossSales += item.lineTotal;
          platformCommission += item.commissionAmount;
          netEarnings += item.sellerEarning;
          if (
            item.status === "confirmed" ||
            item.status === "processing" ||
            item.status === "pending"
          ) {
            pendingCount++;
          }
        }
      });
    });

    return {
      grossSales,
      platformCommission,
      netEarnings,
      totalOrders: sellerOrders.filter((o) => o.status !== "cancelled" && o.status !== "refunded").length,
      pendingCount,
    };
  };

  const getAdminMetrics = () => {
    const activeOrders = orders.filter((o) => o.status !== "cancelled" && o.status !== "refunded");
    const gmv = activeOrders.reduce((s, o) => s + o.subtotal, 0);
    const platformRevenue = activeOrders.reduce(
      (s, o) =>
        s +
        o.items
          .filter((item) => item.status !== "cancelled" && item.status !== "refunded")
          .reduce((is, item) => is + item.commissionAmount, 0),
      0,
    );
    const totalPayouts = Math.max(0, gmv - platformRevenue);

    return {
      gmv,
      platformRevenue,
      totalOrders: activeOrders.length,
      totalPayouts,
    };
  };

  return (
    <OrdersContext.Provider
      value={{
        orders,
        createOrder,
        updateOrderItemStatus,
        cancelOrder,
        markCodPaymentCollected,
        markOrderPaid,
        markOrderPaymentFailed,
        reconcileRefund,
        getOrdersByCustomer,
        getOrdersBySeller,
        getSellerMetrics,
        getAdminMetrics,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error("useOrders must be used within OrdersProvider");
  return ctx;
}
