import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { calculateOrderTotals } from "@shared/constants/pricing";
import type { CartLine } from "@/lib/cart-store";
import type { Address } from "@/lib/auth-store";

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

export type Order = {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: Address;
  paymentMethod: "card" | "eft" | "yoco" | "payfast";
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
  paymentMethod: "card" | "eft" | "yoco" | "payfast";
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
  getOrdersByCustomer: (customerId: string) => Order[];
  getOrdersBySeller: (sellerOwnerId: string, brandName?: string) => Order[];
  getSellerMetrics: (
    sellerOwnerId: string,
    brandName?: string,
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
    paymentStatus: "paid",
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
        productImage: "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?w=900&q=80",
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
        productImage: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=900&q=80",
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
        productImage: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=900&q=80",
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
        productImage: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=900&q=80",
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

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      shippingAddress: input.shippingAddress,
      paymentMethod: input.paymentMethod,
      paymentStatus: "paid",
      status: "confirmed",
      subtotal,
      shippingFee,
      discountAmount,
      totalAmount,
      notes: input.notes,
      placedAt: new Date().toISOString(),
      items: orderItems,
    };

    // If Supabase is configured, attempt RPC/table insertion in background
    if (isSupabaseConfigured) {
      try {
        const supabase = getSupabaseClient();
        void supabase
          .from("orders")
          .insert({
            id: newOrder.id,
            order_number: newOrder.orderNumber,
            customer_id: input.customerId,
            status: "confirmed",
            subtotal,
            shipping_fee: shippingFee,
            discount_amount: discountAmount,
            total_amount: totalAmount,
            currency: "ZAR",
          })
          .then(({ error }) => {
            if (!error && orderItems.length > 0) {
              void supabase.from("order_items").insert(
                orderItems.map((item) => ({
                  id: item.id,
                  order_id: item.orderId,
                  product_id: item.productId,
                  quantity: item.quantity,
                  unit_price: item.unitPrice,
                  status: "confirmed",
                  commission_rate: item.commissionRate,
                  commission_amount: item.commissionAmount,
                  seller_earning: item.sellerEarning,
                })),
              );
            }
          });
      } catch (err) {
        console.warn("Supabase order sync warning:", err);
      }
    }

    const nextOrders = [newOrder, ...orders];
    persist(nextOrders);
    return { ok: true, order: newOrder };
  };

  const updateOrderItemStatus: OrdersContextType["updateOrderItemStatus"] = async (
    orderId,
    itemId,
    status,
    tracking,
  ) => {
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

      return {
        ...order,
        status: compositeStatus,
        items: updatedItems,
      };
    });

    persist(nextOrders);
  };

  const getOrdersByCustomer = (customerId: string) => {
    return orders.filter((o) => o.customerId === customerId);
  };

  const getOrdersBySeller = (sellerOwnerId: string, brandName?: string) => {
    return orders.filter((o) =>
      o.items.some(
        (item) =>
          item.sellerId === sellerOwnerId ||
          (brandName && item.brandName.toLowerCase() === brandName.toLowerCase()),
      ),
    );
  };

  const getSellerMetrics = (sellerOwnerId: string, brandName?: string) => {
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
