import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { calculateOrderTotals } from "@shared/constants/pricing";
import { useEmailCentre } from "@/lib/email-store";
import type { CartLine } from "@/lib/cart-store";
import type { Address } from "@/lib/auth-store";
import type { Product } from "@/lib/mock-data";
import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";
import p6 from "@/assets/p6.jpg";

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

// Seed realistic order history for demo & initial seller/admin visibility
const SEED_ORDERS: Order[] = [
  {
    id: "ord_seed_101",
    orderNumber: "FC-20260920-8F3A2B1C",
    customerId: "cust_seed_1",
    customerName: "Lerato Molefe",
    customerEmail: "lerato.molefe@example.co.za",
    shippingAddress: {
      id: "addr_1",
      label: "Home",
      fullName: "Lerato Molefe",
      street: "142 Jan Smuts Avenue",
      suburb: "Rosebank",
      city: "Johannesburg",
      province: "Gauteng",
      postalCode: "2196",
      phone: "+27 82 555 0192",
    },
    paymentMethod: "card",
    paymentStatus: "pending",
    status: "processing",
    subtotal: 5730,
    shippingFee: 0,
    discountAmount: 0,
    totalAmount: 5730,
    placedAt: new Date(Date.now() - 86400000 * 2).toISOString(), // 2 days ago
    items: [
      {
        id: "item_101_1",
        orderId: "ord_seed_101",
        sellerId: "brand_nyeleti",
        brandName: "Nyeleti Studio",
        brandSlug: "nyeleti-studio",
        productId: "p1",
        productName: "Structured Silk Blazer",
        productImage: p1,
        size: "M",
        color: "Cream",
        unitPrice: 5730,
        quantity: 1,
        lineTotal: 5730,
        commissionRate: 10,
        commissionAmount: 573,
        sellerEarning: 5157,
        status: "processing",
      },
    ],
  },
  {
    id: "ord_seed_102",
    orderNumber: "FC-20260922-9E4B3C2D",
    customerId: "cust_seed_2",
    customerName: "Nadia Mbatha",
    customerEmail: "nadia.mbatha@example.co.za",
    shippingAddress: {
      id: "addr_2",
      label: "Office",
      fullName: "Nadia Mbatha",
      street: "88 Kloof Street",
      suburb: "Gardens",
      city: "Cape Town",
      province: "Western Cape",
      postalCode: "8001",
      phone: "+27 71 888 4410",
    },
    paymentMethod: "yoco",
    paymentStatus: "paid",
    status: "shipped",
    subtotal: 2890,
    shippingFee: 120,
    discountAmount: 0,
    totalAmount: 3010,
    placedAt: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
    items: [
      {
        id: "item_102_1",
        orderId: "ord_seed_102",
        sellerId: "brand_karoo",
        brandName: "Karoo Boot Co.",
        brandSlug: "karoo-boot-co",
        productId: "p2",
        productName: "Handcrafted Chelsea Boots",
        productImage: p2,
        size: "42",
        color: "Caramel",
        unitPrice: 2890,
        quantity: 1,
        lineTotal: 2890,
        commissionRate: 10,
        commissionAmount: 289,
        sellerEarning: 2601,
        status: "shipped",
        carrier: "Courier Guy",
        trackingNumber: "CG-ZA-9920148",
        shippedAt: new Date(Date.now() - 43200000).toISOString(),
      },
    ],
  },
  {
    id: "ord_seed_103",
    orderNumber: "FC-20260923-1F5A4D3E",
    customerId: "cust_seed_3",
    customerName: "Sipho Adams",
    customerEmail: "sipho.adams@example.co.za",
    shippingAddress: {
      id: "addr_3",
      label: "Home",
      fullName: "Sipho Adams",
      street: "12 Florida Road",
      suburb: "Morningside",
      city: "Durban",
      province: "KwaZulu-Natal",
      postalCode: "4001",
      phone: "+27 83 222 9011",
    },
    paymentMethod: "payfast",
    paymentStatus: "paid",
    status: "delivered",
    subtotal: 8940,
    shippingFee: 0,
    discountAmount: 0,
    totalAmount: 8940,
    placedAt: new Date(Date.now() - 3600000 * 5).toISOString(), // 5 hours ago
    items: [
      {
        id: "item_103_1",
        orderId: "ord_seed_103",
        sellerId: "brand_fynn",
        brandName: "Fynn & Sons",
        brandSlug: "fynn-sons",
        productId: "p4",
        productName: "Pleated Linen Trousers",
        productImage: p4,
        size: "32",
        color: "Bone",
        unitPrice: 3200,
        quantity: 2,
        lineTotal: 6400,
        commissionRate: 10,
        commissionAmount: 640,
        sellerEarning: 5760,
        status: "delivered",
        deliveredAt: new Date(Date.now() - 1800000).toISOString(),
      },
      {
        id: "item_103_2",
        orderId: "ord_seed_103",
        sellerId: "brand_nyeleti",
        brandName: "Nyeleti Studio",
        brandSlug: "nyeleti-studio",
        productId: "p6",
        productName: "Minimalist Ribbed Vest",
        productImage: p6,
        size: "L",
        color: "Black",
        unitPrice: 2540,
        quantity: 1,
        lineTotal: 2540,
        commissionRate: 10,
        commissionAmount: 254,
        sellerEarning: 2286,
        status: "delivered",
        deliveredAt: new Date(Date.now() - 1800000).toISOString(),
      },
    ],
  },
];

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);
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
        setOrders(JSON.parse(stored));
      } else {
        setOrders(SEED_ORDERS);
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(SEED_ORDERS));
      }
    } catch {
      setOrders(SEED_ORDERS);
    }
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
