import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { calculateOrderTotals } from "@shared/constants/pricing";
import { useEmailCentre } from "@/lib/email-store";
import { LEGACY_MOCK_PRODUCT_IDS, LEGACY_MOCK_NAMES } from "@/lib/clean-slate";
import type { CartLine } from "@/lib/cart-store";
import type { Address } from "@/lib/auth-store";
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

export type PaymentStatus = "pending" | "authorized" | "paid" | "failed";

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
  markCodPaymentCollected: (orderId: string) => Promise<void>;
  markOrderPaid: (orderId: string, pfPaymentId?: string) => Promise<void>;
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

import { useProducts } from "@/lib/products-store";

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const { decrementStock } = (() => {
    try {
      return useProducts();
    } catch {
      return { decrementStock: () => {} };
    }
  })();
  const emailCentre = (() => {
    try {
      return useEmailCentre();
    } catch {
      return null;
    }
  })();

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

    // Connect to Supabase when configured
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
  }, []);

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
    const shippingFee = totals.shippingFee;
    const discountAmount = totals.discountAmount;
    const totalAmount = totals.totalAmount;

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
    const orderNumber = `FC-${dateStr}-${randomHex}`;
    const orderId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const orderItems: OrderItem[] = input.cartLines.map((line, idx) => {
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
        status: "confirmed",
      };
    });

    const isCod = input.paymentMethod === "cod";

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      shippingAddress: input.shippingAddress,
      paymentMethod: input.paymentMethod,
      paymentStatus: isCod ? "pending" : "paid",
      status: isCod ? "pending" : "confirmed",
      subtotal,
      shippingFee,
      discountAmount,
      totalAmount,
      notes: input.notes,
      placedAt: new Date().toISOString(),
      items: orderItems.map((i) => ({
        ...i,
        status: isCod ? "pending" : "confirmed",
      })),
    };

    const nextOrders = [newOrder, ...orders];
    persist(nextOrders);
    void insertRemoteOrder(newOrder);

    // Decrement stock in catalog for ordered items
    for (const line of input.cartLines) {
      decrementStock(line.product.id, line.qty);
    }

    // Trigger transactional notifications
    if (emailCentre) {
      // 1. Order confirmation to customer
      void emailCentre.sendTransactionalEmail({
        templateId: "order_confirmation",
        to: input.customerEmail,
        toName: input.customerName,
        variables: {
          customerName: input.customerName,
          orderNumber,
          orderDate: new Date().toLocaleDateString("en-ZA"),
          totalAmount: `R${totalAmount.toLocaleString()}`,
          paymentMethod: isCod ? "Cash on Delivery (Pending Delivery)" : input.paymentMethod.toUpperCase(),
          shippingAddress: `${input.shippingAddress.street}, ${input.shippingAddress.city}, ${input.shippingAddress.postalCode}`,
          itemCount: String(newOrder.items.length),
        },
        metadata: { orderId, orderNumber, totalAmount },
      });

      // 2. New order alert to each unique designer/seller brand
      const uniqueBrands = Array.from(new Set(newOrder.items.map((i) => i.brandName)));
      for (const brand of uniqueBrands) {
        const brandItems = newOrder.items.filter((i) => i.brandName === brand);
        const sellerEarnings = brandItems.reduce((acc, i) => acc + i.sellerEarning, 0);
        void emailCentre.sendTransactionalEmail({
          templateId: "seller_new_order",
          to: "merchants@frashioncart.com",
          toName: `${brand} Studio`,
          variables: {
            sellerName: brand,
            brandName: brand,
            orderNumber,
            totalAmount: `R${brandItems.reduce((acc, i) => acc + i.lineTotal, 0).toLocaleString()}`,
            sellerEarnings: `R${sellerEarnings.toLocaleString()}`,
            itemCount: String(brandItems.length),
            itemDetails: brandItems
              .map((i) => `${i.quantity}x ${i.productName} (${i.size || "Standard"})`)
              .join(", "),
          },
          metadata: { orderId, brand, sellerEarnings },
        });
      }
    }

    return { ok: true, order: newOrder };
  };

  const markCodPaymentCollected: OrdersContextType["markCodPaymentCollected"] = async (
    orderId,
  ) => {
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

    if (targetOrder && emailCentre) {
      void emailCentre.sendTransactionalEmail({
        templateId: "payment_success",
        to: targetOrder.customerEmail,
        toName: targetOrder.customerName,
        variables: {
          customerName: targetOrder.customerName,
          orderNumber: targetOrder.orderNumber,
          amount: `R${targetOrder.totalAmount.toLocaleString()}`,
          paymentMethod: "Cash on Delivery",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
      });
    }
  };

  const markOrderPaid: OrdersContextType["markOrderPaid"] = async (orderId, pfPaymentId) => {
    let targetOrder: Order | undefined;
    const nextOrders = orders.map((order) => {
      if (order.id !== orderId) return order;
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
    persist(nextOrders);

    if (targetOrder) {
      void updateRemoteOrderStatus(orderId, {
        status: targetOrder.status,
        paymentStatus: "paid",
        notes: targetOrder.notes,
      });
      for (const item of targetOrder.items) {
        void updateRemoteOrderItemStatus(orderId, item.id, item.status);
      }
    }

    if (targetOrder && emailCentre) {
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
  };

  const updateOrderItemStatus: OrdersContextType["updateOrderItemStatus"] = async (
    orderId,
    itemId,
    status,
    tracking,
  ) => {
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

      // Compute composite order status
      const allStatuses = updatedItems.map((i) => i.status);
      let compositeStatus: OrderStatus = order.status;
      if (allStatuses.every((s) => s === "delivered")) compositeStatus = "delivered";
      else if (allStatuses.some((s) => s === "shipped")) compositeStatus = "shipped";
      else if (allStatuses.some((s) => s === "processing" || s === "confirmed"))
        compositeStatus = "processing";

      const updatedOrder = {
        ...order,
        status: compositeStatus,
        items: updatedItems,
      };
      if (status === "shipped") shippedOrder = updatedOrder;
      return updatedOrder;
    });

    persist(nextOrders);
    void updateRemoteOrderItemStatus(orderId, itemId, status, tracking);
    const updatedTarget = nextOrders.find((o) => o.id === orderId);
    if (updatedTarget) {
      void updateRemoteOrderStatus(orderId, { status: updatedTarget.status });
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
      order.items.forEach((item) => {
        if (
          item.sellerId === sellerOwnerId ||
          (brandName && item.brandName.toLowerCase() === brandName.toLowerCase())
        ) {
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
      totalOrders: sellerOrders.length,
      pendingCount,
    };
  };

  const getAdminMetrics = () => {
    const gmv = orders.reduce((s, o) => s + o.subtotal, 0);
    const platformRevenue = orders.reduce(
      (s, o) => s + o.items.reduce((is, item) => is + item.commissionAmount, 0),
      0,
    );
    const totalPayouts = gmv - platformRevenue;

    return {
      gmv,
      platformRevenue,
      totalOrders: orders.length,
      totalPayouts,
    };
  };

  return (
    <OrdersContext.Provider
      value={{
        orders,
        createOrder,
        updateOrderItemStatus,
        markCodPaymentCollected,
        markOrderPaid,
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
