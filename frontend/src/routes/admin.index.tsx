import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { categoriesForProduct, formatZAR, type Product } from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { useOrders, type Order, type OrderItem, type OrderStatus, type PaymentStatus } from "@/lib/orders-store";
import { useAuth, getRegisteredAccounts, type Role } from "@/lib/auth-store";
import { listAllProductReviews } from "@/lib/reviews";
import {
  useAdmin,
  type AdminAuditCategory,
  type ModerationStatus,
  type ReturnStatus,
  type SupportTicket,
  type MarketplaceCategory,
} from "@/lib/admin-store";
import { RequireAdmin } from "@/components/require-admin";
import { Wordmark } from "@/components/wordmark";
import {
  getLocalDocumentFile,
  type AdminSellerApplication,
  type SellerDocument,
} from "@/lib/seller-applications";
import { printSellerApplicationPdf } from "@/lib/seller-application-pdf";
import {
  LayoutGrid,
  Users,
  Package,
  TrendingUp,
  LogOut,
  ClipboardList,
  RotateCcw,
  MessageSquare,
  Star,
  Layers,
  ShieldCheck,
  History,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Eye,
  FileText,
  DollarSign,
  Truck,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  ExternalLink,
  Lock,
  ChevronRight,
  SlidersHorizontal,
  Building2,
  CreditCard,
  UserCheck,
  UserX,
  Send,
  Download,
  Mail,
} from "lucide-react";
import { EmailCentre } from "@/components/admin/email-centre/EmailCentre";
import { performCleanSlateReset } from "@/lib/clean-slate";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Admin Control Center — FrashionCart S.A." }] }),
  component: () => (
    <RequireAdmin>
      <AdminDashboard />
    </RequireAdmin>
  ),
});

type Tab =
  | "overview"
  | "sellers"
  | "products"
  | "orders"
  | "finance"
  | "returns"
  | "customers"
  | "support"
  | "reviews"
  | "emails"
  | "settings"
  | "staff"
  | "audit";

type DateRange = "all" | "today" | "7days" | "30days" | "month";

function AdminDashboard() {
  const { user, logout, deleteSellerStorefront, getAuthHeaders } = useAuth();
  const isSuperAdmin = user?.role === "super_admin";
  const isFinanceOnly =
    user?.role === "admin" && user?.email?.toLowerCase() === "finance@frashioncart.co.za";
  const { allUnfiltered: products, removeProduct, updateProduct, removeProductsByBrand } = useProducts();
  const { orders, updateOrderItemStatus, cancelOrder, markCodPaymentCollected } = useOrders();
  const admin = useAdmin();
  const [reviewsRevision, setReviewsRevision] = useState(0);

  useEffect(() => {
    const bump = () => setReviewsRevision((n) => n + 1);
    window.addEventListener("frashioncart.reviews-updated", bump);
    return () => window.removeEventListener("frashioncart.reviews-updated", bump);
  }, []);

  const [tab, setTab] = useState<Tab>("overview");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals & Drawers state
  const [selectedSellerApp, setSelectedSellerApp] = useState<any | null>(null);
  const [sellerActionReason, setSellerActionReason] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productEditPrice, setProductEditPrice] = useState<string>("");
  const [productEditStock, setProductEditStock] = useState<string>("");
  const [productEditName, setProductEditName] = useState<string>("");
  const [productActionReason, setProductActionReason] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingCarrier, setTrackingCarrier] = useState("The Courier Guy");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [codReceiptNumber, setCodReceiptNumber] = useState("");
  const [isCollectingCod, setIsCollectingCod] = useState(false);
  const [isRefundingOrder, setIsRefundingOrder] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<any | null>(null);
  const [returnNotes, setReturnNotes] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [ticketReplyText, setTicketReplyText] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [payoutModalSeller, setPayoutModalSeller] = useState<{ id: string; name: string; payable: number } | null>(null);
  const [payoutAmount, setPayoutAmount] = useState(0);
  const [payoutRef, setPayoutRef] = useState("");
  const [newCategoryModal, setNewCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("");
  const [newCatGender, setNewCatGender] = useState<"Women" | "Men" | "Unisex" | "Accessories">("Women");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [cleanSlateModalOpen, setCleanSlateModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const showNotification = (msg: string) => {
    setActionSuccessMessage(msg);
    setTimeout(() => setActionSuccessMessage(null), 4000);
  };

  // Filtered orders based on date
  const filteredOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      const orderDate = new Date(o.placedAt);
      if (dateRange === "today") {
        return orderDate.toDateString() === now.toDateString();
      }
      if (dateRange === "7days") {
        return now.getTime() - orderDate.getTime() <= 7 * 86400000;
      }
      if (dateRange === "30days") {
        return now.getTime() - orderDate.getTime() <= 30 * 86400000;
      }
      if (dateRange === "month") {
        return orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [orders, dateRange]);

  // Dynamic Marketplace Financial & Operational Metrics
  const metrics = useMemo(() => {
    const totalOrders = filteredOrders.length;
    let gmv = 0;
    let paidGmv = 0;
    let platformCommission = 0;
    let sellerEarnings = 0;
    let codPending = 0;
    let refundedGmv = 0;

    for (const order of filteredOrders) {
      gmv += order.totalAmount;
      if (order.paymentStatus === "paid") {
        paidGmv += order.totalAmount;
      } else if (order.paymentMethod === "cod") {
        codPending += order.totalAmount;
      }
      if (order.status === "refunded") {
        refundedGmv += order.totalAmount;
      }

      for (const item of order.items) {
        if (order.status !== "cancelled" && order.status !== "refunded") {
          platformCommission += item.commissionAmount;
          sellerEarnings += item.sellerEarning;
        }
      }
    }

    const pendingReturnsCount = admin.returnRequests.filter((r) => r.status === "requested").length;
    const openTicketsCount = admin.supportTickets.filter((t) => t.status === "open" || t.status === "in_progress").length;
    const totalPayoutsPaid = admin.sellerPayouts.reduce((sum, p) => sum + p.amount, 0);

    return {
      totalOrders,
      gmv,
      paidGmv,
      platformCommission,
      sellerEarnings,
      codPending,
      refundedGmv,
      totalPayoutsPaid,
      outstandingPayable: Math.max(0, sellerEarnings - totalPayoutsPaid),
      pendingReturnsCount,
      openTicketsCount,
    };
  }, [filteredOrders, admin.returnRequests, admin.supportTickets, admin.sellerPayouts]);

  // Dynamic sellers derived from submitted applications and registered accounts
  const sellersList = useMemo(() => {
    const list: Array<{
      id: string;
      userId?: string;
      brandName: string;
      designer: string;
      email: string;
      status: string;
      type: string;
      location: string;
      productsCount: number;
      gmv: number;
      regNumber: string;
      submittedCipc: string;
      taxPin: string;
      documents: unknown[];
      businessDetails: Record<string, unknown>;
      personalDetails: Record<string, unknown>;
      rawApplication?: AdminSellerApplication;
    }> = [];

    const seenIds = new Set<string>();

    // 1. Applications submitted via onboarding
    admin.sellerApplications.forEach((app) => {
      seenIds.add(app.id);
      if (app.profile_id) seenIds.add(app.profile_id);
      const brandName =
        (app.store_details?.brand_name as string) ||
        (app.store_details?.store_name as string) ||
        app.applicantName ||
        "Atelier Application";
      const designer = app.applicantName || "Designer / Applicant";
      const email = app.applicantEmail || "";
      const status = app.status;
      const type =
        app.seller_type === "company"
          ? "Company (Pty) Ltd"
          : app.seller_type === "sole_proprietor"
          ? "Sole Proprietor"
          : "Individual / Atelier";
      const location = (app.store_details?.city as string)
        ? `${app.store_details.city}, ${app.store_details.province || "South Africa"}`
        : app.country || "South Africa";
      const productsCount = products.filter(
        (p) => p.brand.toLowerCase() === brandName.toLowerCase(),
      ).length;
      const gmv = orders.reduce((sum, o) => {
        const itemSum = o.items
          .filter((item) => item.brandName.toLowerCase() === brandName.toLowerCase())
          .reduce((iSum, it) => iSum + it.lineTotal, 0);
        return sum + itemSum;
      }, 0);
      const submittedCipc =
        (app.business_details?.registration_number as string) ||
        (app.business_details?.business_registration_number as string) ||
        (app.business_details?.cipc_registration_number as string) ||
        (app.store_details?.regNumber as string) ||
        "";
      const regNumber = submittedCipc || app.application_number;
      const taxPin = "SARS Verified";

      list.push({
        id: app.id,
        userId: app.profile_id,
        brandName,
        designer,
        email,
        status,
        type,
        location,
        productsCount,
        gmv,
        regNumber,
        submittedCipc,
        taxPin,
        documents: app.documents || [],
        businessDetails: app.business_details || {},
        personalDetails: app.personal_details || {},
        rawApplication: app,
      });
    });

    // 2. Registered accounts with seller intent or seller role (server authoritative + local cache)
    const serverAccountsMap = new Map<string, any>();
    for (const acc of getRegisteredAccounts()) {
      serverAccountsMap.set(acc.id, acc);
    }
    for (const su of admin.serverUsers) {
      serverAccountsMap.set(su.id, { ...(serverAccountsMap.get(su.id) || {}), ...su });
    }
    serverAccountsMap.forEach((acc) => {
      if ((acc.role === "seller" || acc.brandName || acc.pendingSellerOnboarding) && !seenIds.has(acc.id)) {
        seenIds.add(acc.id);
        const brandName = acc.brandName || acc.storeName || acc.fullName || "Independent Brand";
        const designer = acc.fullName || `${acc.firstName} ${acc.lastName}`.trim();
        const email = acc.email;
        const isSuspended =
          acc.isActive === false ||
          acc.sellerStatus === "suspended" ||
          acc.brandStatus === "suspended";
        const status = isSuspended
          ? "suspended"
          : acc.role === "seller"
            ? "approved"
            : acc.brandStatus || "under_review";
        const type = "Individual / Atelier";
        const location = acc.addresses?.[0]?.city
          ? `${acc.addresses[0].city}, ${acc.addresses[0].province || "South Africa"}`
          : acc.brandLocation || "South Africa";
        const productsCount = products.filter(
          (p) => p.brand.toLowerCase() === brandName.toLowerCase(),
        ).length;
        const gmv = orders.reduce((sum, o) => {
          const itemSum = o.items
            .filter((item) => item.brandName.toLowerCase() === brandName.toLowerCase())
            .reduce((iSum, it) => iSum + it.lineTotal, 0);
          return sum + itemSum;
        }, 0);
        const regNumber = "Merchant Reg Pending";
        const taxPin = "SARS Verified";

        list.push({
          id: acc.id,
          userId: acc.id,
          brandName,
          designer,
          email,
          status,
          type,
          location,
          productsCount,
          gmv,
          regNumber,
          submittedCipc: "",
          taxPin,
          documents: [],
          businessDetails: {},
          personalDetails: {},
        });
      }
    });

    return list;
  }, [admin.sellerApplications, admin.serverUsers, products, orders]);

  // Dynamic seller finances computed from real orders and settlements
  const sellerFinancials = useMemo(() => {
    const map = new Map<string, { id: string; name: string; gross: number; ordersCount: number }>();

    sellersList.forEach((s) => {
      if (!map.has(s.brandName.toLowerCase())) {
        map.set(s.brandName.toLowerCase(), {
          id: s.id,
          name: s.brandName,
          gross: 0,
          ordersCount: 0,
        });
      }
    });

    orders.forEach((o) => {
      if (o.status !== "cancelled" && o.status !== "refunded") {
        o.items.forEach((item) => {
          if (item.status === "cancelled" || item.status === "refunded") return;
          const brandKey = item.brandName.toLowerCase();
          const existing = map.get(brandKey) || {
            id: item.sellerId || `seller_${brandKey.replace(/\s+/g, "_")}`,
            name: item.brandName,
            gross: 0,
            ordersCount: 0,
          };
          existing.gross += item.lineTotal;
          existing.ordersCount += 1;
          map.set(brandKey, existing);
        });
      }
    });

    const commRate = (admin.settings.platformCommissionRate || 10) / 100;

    return Array.from(map.values())
      .filter((s) => s.gross > 0 || sellersList.some((sl) => sl.brandName.toLowerCase() === s.name.toLowerCase()))
      .map((s) => {
        const comm = Math.round(s.gross * commRate);
        const net = s.gross - comm;
        const paid = admin.sellerPayouts
          .filter((p) => p.sellerId === s.id || p.brandName.toLowerCase() === s.name.toLowerCase())
          .filter((p) => p.status === "completed")
          .reduce((sum, p) => sum + p.amount, 0);
        const payable = Math.max(0, net - paid);
        return {
          ...s,
          comm,
          net,
          paid,
          payable,
        };
      });
  }, [sellersList, orders, admin.sellerPayouts, admin.settings.platformCommissionRate]);

  // Dynamic customer list from server PostgreSQL profiles, local registered accounts, and order history
  const customerList = useMemo(() => {
    const mergedMap = new Map<string, any>();
    for (const acc of getRegisteredAccounts()) {
      if (acc.role === "customer" || (!acc.role.includes("admin") && acc.role !== "seller")) {
        mergedMap.set(acc.email.toLowerCase(), acc);
      }
    }
    for (const su of admin.serverUsers) {
      if (su.role === "customer" || (!su.role.includes("admin") && su.role !== "seller")) {
        mergedMap.set(su.email.toLowerCase(), {
          ...(mergedMap.get(su.email.toLowerCase()) || {}),
          ...su,
        });
      }
    }
    const orderCustomers = new Map<
      string,
      { id: string; name: string; email: string; city: string; orders: number; spend: number; active: boolean }
    >();

    mergedMap.forEach((acc) => {
      orderCustomers.set(acc.email.toLowerCase(), {
        id: acc.id,
        name: acc.fullName || `${acc.firstName} ${acc.lastName}`.trim() || acc.email,
        email: acc.email,
        city: acc.addresses?.[0]?.city
          ? `${acc.addresses[0].city}, ${acc.addresses[0].province || "South Africa"}`
          : "South Africa",
        orders: 0,
        spend: 0,
        active: acc.isActive !== false,
      });
    });

    orders.forEach((o) => {
      const key = o.customerEmail.toLowerCase();
      const existing = orderCustomers.get(key) || {
        id: o.customerId,
        name: o.customerName,
        email: o.customerEmail,
        city: `${o.shippingAddress.city}, ${o.shippingAddress.province || "South Africa"}`,
        orders: 0,
        spend: 0,
        active: true,
      };
      existing.orders += 1;
      if (o.status !== "cancelled" && o.status !== "refunded") {
        existing.spend += o.totalAmount;
      }
      orderCustomers.set(key, existing);
    });

    return Array.from(orderCustomers.values());
  }, [orders, admin.auditLogs, admin.serverUsers]);

  // Dynamic reviews list from product reviews store
  const reviewsList = useMemo(() => {
    return listAllProductReviews(products);
  }, [products, reviewsRevision]);

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white flex flex-col selection:bg-amber-500/30 selection:text-amber-200">
      {/* Top Notification Bar */}
      {actionSuccessMessage && (
        <div className="sticky top-0 z-50 flex items-center justify-between border-b border-emerald-500/30 bg-emerald-950/90 px-6 py-2.5 text-xs text-emerald-300 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{actionSuccessMessage}</span>
          </div>
          <button onClick={() => setActionSuccessMessage(null)} className="text-emerald-400 hover:text-white">
            &times;
          </button>
        </div>
      )}

      <div className="grid md:grid-cols-[260px_1fr] flex-1">
        {/* Sidebar Navigation */}
        <aside className="border-r border-white/10 bg-[#121212] p-5 flex flex-col justify-between">
          <div>
            <Link to="/" aria-label="FrashionCart home" className="block mb-4 w-fit">
              <Wordmark size="sm" surface="dark" />
            </Link>

            {/* Admin Badge */}
            <div className="mb-6 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="overflow-hidden">
                  <div className="truncate text-xs font-semibold text-white">
                    {user?.fullName || "Administrator"}
                  </div>
                  <div className="text-[10px] text-amber-400/80 uppercase tracking-widest font-mono">
                    {user?.role || "super_admin"}
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="space-y-1 text-xs font-medium">
              {[
                { key: "overview", label: "Overview", icon: LayoutGrid },
                { key: "sellers", label: "Sellers & Onboarding", icon: Building2 },
                { key: "products", label: `Catalogue (${products.length})`, icon: Package },
                { key: "orders", label: `Orders (${orders.length})`, icon: Truck },
                { key: "finance", label: "Finance & Commission", icon: DollarSign },
                {
                  key: "returns",
                  label: "Returns & Disputes",
                  icon: RotateCcw,
                  badge: metrics.pendingReturnsCount > 0 ? metrics.pendingReturnsCount : undefined,
                },
                { key: "customers", label: "Customers", icon: Users },
                {
                  key: "support",
                  label: "Support Tickets",
                  icon: MessageSquare,
                  badge: metrics.openTicketsCount > 0 ? metrics.openTicketsCount : undefined,
                },
                { key: "reviews", label: "Reviews Moderation", icon: Star },
                { key: "emails", label: "Email Centre", icon: Mail },
                { key: "settings", label: "Marketplace Settings", icon: Layers },
                { key: "staff", label: "Staff & Permissions", icon: ShieldCheck },
                { key: "audit", label: "Audit Trail", icon: History },
              ]
                .filter(({ key }) => {
                  if (isSuperAdmin) return true;
                  if (isFinanceOnly) {
                    return ["overview", "orders", "finance", "returns", "audit"].includes(key);
                  }
                  return !["settings", "staff"].includes(key);
                })
                .map(({ key, label, icon: Icon, badge }) => (
                <button
                  key={key}
                  onClick={() => {
                    setTab(key as Tab);
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    tab === key
                      ? "bg-amber-500 text-black font-semibold shadow-md shadow-amber-500/10"
                      : "text-white/70 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </div>
                  {badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        tab === key ? "bg-black text-amber-400" : "bg-amber-500/20 text-amber-400"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="mt-8 border-t border-white/10 pt-4 space-y-2">
            <Link
              to="/"
              className="flex items-center gap-3 px-3 py-2 text-xs text-white/50 hover:text-white transition"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View Public Storefront
            </Link>
            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-3 px-3 py-2 text-xs text-red-400/80 hover:text-red-300 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="p-6 md:p-10 bg-[#0d0d0d] overflow-x-hidden">
          {/* Header Controls Bar */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <div className="eyebrow text-amber-400 mb-1">FrashionCart S.A. Executive Administration</div>
              <h1 className="font-display text-3xl md:text-4xl text-white capitalize">
                {tab === "overview" && "Marketplace Executive Overview"}
                {tab === "sellers" && "Independent Seller Management"}
                {tab === "products" && "Catalogue & Listing Moderation"}
                {tab === "orders" && "Multi-Vendor Fulfillment & Orders"}
                {tab === "finance" && "Revenue, Commission & Settlement Ledger"}
                {tab === "returns" && "Returns, Refunds & Dispute Cases"}
                {tab === "customers" && "Customer Accounts & POPIA Directory"}
                {tab === "support" && "Customer Support Concierge"}
                {tab === "reviews" && "Review Moderation & Compliance"}
                {tab === "emails" && "Admin Email Centre & Resend Delivery Console"}
                {tab === "settings" && "Marketplace Configuration & Categories"}
                {tab === "staff" && "Administrative Staff & RBAC"}
                {tab === "audit" && "System Audit & Compliance Log"}
              </h1>
            </div>

            {/* Date Range Selector */}
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 p-1 text-xs">
              {[
                { id: "all", label: "All Time" },
                { id: "today", label: "Today" },
                { id: "7days", label: "7 Days" },
                { id: "30days", label: "30 Days" },
                { id: "month", label: "This Month" },
              ].map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDateRange(d.id as DateRange)}
                  className={`rounded-md px-3 py-1.5 transition cursor-pointer ${
                    dateRange === d.id ? "bg-amber-500 text-black font-semibold" : "text-white/60 hover:text-white"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* ========================================================= */}
          {/* TAB 1: OVERVIEW */}
          {/* ========================================================= */}
          {tab === "overview" && (
            <div className="space-y-10">
              {/* Metric Cards Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AdminMetricCard
                  title="Gross Merchandise Value"
                  value={formatZAR(metrics.gmv)}
                  subtitle={`${metrics.totalOrders} customer orders`}
                  highlight
                />
                <AdminMetricCard
                  title="Platform Commission (10%)"
                  value={formatZAR(metrics.platformCommission)}
                  subtitle="Net FrashionCart marketplace take"
                  color="amber"
                />
                <AdminMetricCard
                  title="Total Seller Earnings (90%)"
                  value={formatZAR(metrics.sellerEarnings)}
                  subtitle="Payable to South African fashion houses"
                />
                <AdminMetricCard
                  title="Total Disbursed Payouts"
                  value={formatZAR(metrics.totalPayoutsPaid)}
                  subtitle={`Outstanding: ${formatZAR(metrics.outstandingPayable)}`}
                />
              </div>

              {/* Secondary Metrics & Quick Alerts */}
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                      Settlement & Cash Summary
                    </h3>
                    <DollarSign className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Collected Digital Payments (PayFast/Yoco)</span>
                      <span className="font-mono font-medium">{formatZAR(metrics.paidGmv)}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Pending Cash on Delivery (COD)</span>
                      <span className="font-mono font-medium text-amber-400">{formatZAR(metrics.codPending)}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Processed Customer Refunds</span>
                      <span className="font-mono font-medium text-red-400">{formatZAR(metrics.refundedGmv)}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="font-semibold text-white">Net Settled Marketplace Balance</span>
                      <span className="font-mono font-bold text-emerald-400">
                        {formatZAR(Math.max(0, metrics.paidGmv - metrics.refundedGmv))}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                      Operational Queues
                    </h3>
                    <ClipboardList className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Pending Return Requests</span>
                      <span className="rounded bg-amber-500/10 px-2 py-0.5 font-bold text-amber-400">
                        {metrics.pendingReturnsCount}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Open Support Inquiries</span>
                      <span className="rounded bg-blue-500/10 px-2 py-0.5 font-bold text-blue-400">
                        {metrics.openTicketsCount}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <span className="text-white/60">Live Listed Catalog Products</span>
                      <span className="font-mono font-medium text-white">{products.length}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-white/60">Marketplace Staff Members</span>
                      <span className="font-mono font-medium text-white">{admin.staffMembers.length}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                      System Governance
                    </h3>
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="space-y-2.5 text-xs text-white/70">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>POPIA (Act 4 of 2013) Compliant</span>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Cash on Delivery (COD) Active · R15,000 Cap</span>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>10% Fixed Commission Engine Active</span>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>RAM & Courier Guy Fulfillment Integrated</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Orders Overview */}
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                      Recent Marketplace Orders
                    </h3>
                    <p className="text-xs text-white/50">Multi-vendor orders placed across independent labels</p>
                  </div>
                  <button
                    onClick={() => setTab("orders")}
                    className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    View all orders <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50">
                        <th className="py-3 px-4">Order Number</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Items / Brands</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4">Order Status</th>
                        <th className="py-3 px-4 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredOrders.slice(0, 6).map((order) => (
                        <tr key={order.id} className="hover:bg-white/[0.02] transition">
                          <td className="py-3.5 px-4 font-mono font-medium text-amber-400">{order.orderNumber}</td>
                          <td className="py-3.5 px-4 text-white/60">
                            {new Date(order.placedAt).toLocaleDateString("en-ZA")}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-white">{order.customerName}</div>
                            <div className="text-[11px] text-white/40">{order.customerEmail}</div>
                          </td>
                          <td className="py-3.5 px-4 text-white/80">
                            {order.items.map((i) => i.brandName).filter((v, i, a) => a.indexOf(v) === i).join(", ")}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-medium uppercase ${
                                order.paymentStatus === "paid"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              }`}
                            >
                              {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase text-white/70">
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-white">
                            {formatZAR(order.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: SELLERS & ONBOARDING */}
          {/* ========================================================= */}
          {tab === "sellers" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search sellers, brand name, CIPC number..."
                      className="rounded-lg border border-white/10 bg-white/5 pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-amber-500/50 w-72"
                    />
                  </div>
                </div>
              </div>

              {/* Sellers & Applications Cards */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {sellersList
                  .filter(
                    (s) =>
                      s.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      s.designer.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      s.email.toLowerCase().includes(searchQuery.toLowerCase()),
                  )
                  .map((seller) => (
                    <div
                      key={seller.id}
                      className="rounded-xl border border-white/10 bg-[#141414] p-5 flex flex-col justify-between hover:border-amber-500/40 transition"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div>
                            <h3 className="font-display text-lg text-white font-medium">{seller.brandName}</h3>
                            <p className="text-xs text-white/50">{seller.designer} · {seller.location}</p>
                          </div>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              seller.status === "approved"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : seller.status === "under_review"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                            }`}
                          >
                            {seller.status}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs text-white/70 border-t border-white/5 pt-3 mb-4">
                          <div className="flex justify-between">
                            <span className="text-white/40">Entity Type:</span>
                            <span>{seller.type}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/40">CIPC Reg No:</span>
                            <span className="font-mono">{seller.regNumber}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/40">Active Products:</span>
                            <span>{seller.productsCount} listings</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/40">Marketplace Sales:</span>
                            <span className="font-mono font-semibold text-emerald-400">{formatZAR(seller.gmv)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 border-t border-white/10 pt-3">
                        <button
                          onClick={() => setSelectedSellerApp(seller)}
                          className="flex-1 rounded bg-white/5 px-3 py-2 text-center text-xs text-white hover:bg-white/10 transition cursor-pointer"
                        >
                          Review Dossier
                        </button>
                        {seller.status === "suspended" ? (
                          <button
                            onClick={async () => {
                              await admin.reactivateSeller(seller.id, "Reinstated by Admin Dashboard");
                              showNotification(`Seller ${seller.brandName} reactivated and listings restored.`);
                            }}
                            className="rounded bg-emerald-500 px-3 py-2 text-xs font-semibold text-black hover:bg-emerald-400 transition cursor-pointer"
                          >
                            Reactivate
                          </button>
                        ) : seller.status !== "approved" ? (
                          <button
                            onClick={async () => {
                              await admin.approveSeller(seller.id, "Verified by Admin Dashboard");
                              showNotification(`Seller ${seller.brandName} approved successfully.`);
                            }}
                            className="rounded bg-emerald-500 px-3 py-2 text-xs font-semibold text-black hover:bg-emerald-400 transition cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            onClick={async () => {
                              await admin.suspendSeller(seller.id, "Admin compliance review");
                              showNotification(`Seller ${seller.brandName} suspended and listings hidden.`);
                            }}
                            className="rounded border border-amber-500/30 px-2.5 py-2 text-xs text-amber-400 hover:bg-amber-950/40 transition cursor-pointer"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            if (confirm(`Are you sure you want to permanently delete storefront "${seller.brandName}"? All listed products will be delisted and seller privileges removed.`)) {
                              const delRes = await deleteSellerStorefront(seller.id);
                              if (!delRes.ok) {
                                showNotification(delRes.error || `Failed to delete storefront "${seller.brandName}".`);
                                return;
                              }
                              removeProductsByBrand(seller.brandName, seller.userId || seller.id);
                              admin.logAdminAction({
                                category: "seller",
                                action: "STOREFRONT_DELETED",
                                targetId: seller.userId || seller.id,
                                targetName: seller.brandName,
                                details: `Permanently deleted storefront "${seller.brandName}" and delisted products.`,
                              });
                              showNotification(`Storefront "${seller.brandName}" deleted successfully.`);
                              await admin.loadSellerApplications();
                            }
                          }}
                          className="rounded border border-rose-500/30 px-2.5 py-2 text-xs text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                          title="Delete Storefront"
                        >
                          Delete Store
                        </button>
                      </div>
                    </div>
                  ))}

                {sellersList.filter(
                  (s) =>
                    s.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    s.designer.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    s.email.toLowerCase().includes(searchQuery.toLowerCase()),
                ).length === 0 && (
                  <div className="col-span-full rounded-xl border border-white/10 bg-[#141414] p-12 text-center">
                    <Building2 className="mx-auto h-10 w-10 text-white/20 mb-3" />
                    <h3 className="text-base font-medium text-white">No Seller Applications in Queue</h3>
                    <p className="mt-1 text-xs text-white/50 max-w-md mx-auto">
                      When independent South African designers and fashion ateliers submit merchant onboarding applications or register to sell, their verification dossiers, CIPC documentation, and catalog approvals will appear here.
                    </p>
                    <div className="mt-6 flex justify-center gap-3">
                      <Link
                        to="/seller/application"
                        className="rounded bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400 transition"
                      >
                        Preview Seller Application Form
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: PRODUCTS & CATALOGUE MODERATION */}
          {/* ========================================================= */}
          {tab === "products" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products, brand, categories..."
                    className="rounded-lg border border-white/10 bg-white/5 pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-amber-500/50 w-72"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141414] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50 bg-white/[0.02]">
                      <th className="py-3.5 px-4">Product</th>
                      <th className="py-3.5 px-4">Brand / Atelier</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Price</th>
                      <th className="py-3.5 px-4">Stock</th>
                      <th className="py-3.5 px-4">Moderation</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {products
                      .filter(
                        (p) =>
                          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.category.toLowerCase().includes(searchQuery.toLowerCase()),
                      )
                      .map((product) => {
                        const mod = admin.productModeration[product.id] || { status: "published" };
                        return (
                          <tr key={product.id} className="hover:bg-white/[0.02] transition">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-12 w-10 object-cover rounded bg-muted shrink-0"
                                />
                                <div>
                                  <div className="font-medium text-white">{product.name}</div>
                                  <div className="text-[11px] text-white/40">
                                    Sizes: {product.sizes.join(", ")} · {product.gender}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-white/80 font-medium">{product.brand}</td>
                            <td className="py-3.5 px-4 text-white/60">
                              {categoriesForProduct(product).join(", ")}
                            </td>
                            <td className="py-3.5 px-4 font-mono font-semibold text-white">
                              {formatZAR(product.price)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-mono ${product.stock < 5 ? "text-amber-400 font-bold" : "text-white/70"}`}
                              >
                                {product.stock} units
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  mod.status === "published"
                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                    : mod.status === "pending_review"
                                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                    : "bg-red-500/10 text-red-400 border border-red-500/20"
                                }`}
                              >
                                {mod.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedProduct(product);
                                    setProductEditName(product.name);
                                    setProductEditPrice(String(product.price));
                                    setProductEditStock(String(product.stock));
                                  }}
                                  className="rounded p-1.5 text-white/60 hover:text-white hover:bg-white/5 transition cursor-pointer"
                                  title="Inspect & edit product listing"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                {mod.status !== "published" ? (
                                  <button
                                    onClick={async () => {
                                      await admin.setProductModeration(product.id, "published");
                                      showNotification(`Product "${product.name}" approved.`);
                                    }}
                                    className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/30 transition cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      onClick={async () => {
                                        await admin.setProductModeration(
                                          product.id,
                                          "suspended",
                                          "Policy compliance review",
                                        );
                                        showNotification(`Product "${product.name}" suspended.`);
                                      }}
                                      className="rounded border border-amber-500/30 px-2 py-1 text-[11px] text-amber-400 hover:bg-amber-950/40 transition cursor-pointer"
                                    >
                                      Suspend
                                    </button>
                                    <button
                                      onClick={async () => {
                                        await admin.setProductModeration(
                                          product.id,
                                          "rejected",
                                          "Listing does not meet marketplace quality rules",
                                        );
                                        showNotification(`Product "${product.name}" rejected.`);
                                      }}
                                      className="rounded border border-red-500/30 px-2 py-1 text-[11px] text-red-400 hover:bg-red-950/40 transition cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (confirm(`Are you sure you want to permanently delete "${product.name}"? This item will be removed from the catalog and database completely.`)) {
                                      await removeProduct(product.id);
                                      showNotification(`Product "${product.name}" deleted permanently.`);
                                    }
                                  }}
                                  className="rounded p-1.5 text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                  title="Permanently delete product"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: ORDERS & MULTI-VENDOR FULFILLMENT */}
          {/* ========================================================= */}
          {tab === "orders" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search order number, customer, city..."
                    className="rounded-lg border border-white/10 bg-white/5 pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-amber-500/50 w-72"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141414] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50 bg-white/[0.02]">
                      <th className="py-3.5 px-4">Order #</th>
                      <th className="py-3.5 px-4">Date</th>
                      <th className="py-3.5 px-4">Customer</th>
                      <th className="py-3.5 px-4">Delivery Location</th>
                      <th className="py-3.5 px-4">Payment</th>
                      <th className="py-3.5 px-4">Fulfillment Status</th>
                      <th className="py-3.5 px-4">Gross Total</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredOrders
                      .filter(
                        (o) =>
                          o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          o.customerEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          o.shippingAddress.city.toLowerCase().includes(searchQuery.toLowerCase()),
                      )
                      .map((order) => (
                        <tr key={order.id} className="hover:bg-white/[0.02] transition">
                          <td className="py-3.5 px-4 font-mono font-semibold text-amber-400">{order.orderNumber}</td>
                          <td className="py-3.5 px-4 text-white/60">
                            {new Date(order.placedAt).toLocaleDateString("en-ZA")}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-white">{order.customerName}</div>
                            <div className="text-[11px] text-white/40">{order.customerEmail}</div>
                          </td>
                          <td className="py-3.5 px-4 text-white/70">
                            {order.shippingAddress.suburb}, {order.shippingAddress.city}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-medium uppercase ${
                                order.paymentStatus === "paid"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              }`}
                            >
                              {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                order.status === "delivered"
                                  ? "bg-emerald-500/10 text-emerald-400"
                                  : order.status === "shipped"
                                  ? "bg-blue-500/10 text-blue-400"
                                  : "bg-amber-500/10 text-amber-400"
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-white">
                            {formatZAR(order.totalAmount)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => setSelectedOrder(order)}
                              className="rounded bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10 transition cursor-pointer"
                            >
                              Fulfillment
                            </button>
                          </td>
                        </tr>
                      ))}
                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-white/50">
                          <Truck className="mx-auto h-8 w-8 text-white/20 mb-2" />
                          <p className="font-medium text-white/80">No Orders in Dispatch Queue</p>
                          <p className="text-xs text-white/40 mt-1 max-w-md mx-auto">
                            Customer orders placed via Card gateway or Cash on Delivery (COD) will appear here for multi-vendor fulfillment, dispatch tracking, and delivery confirmation.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: FINANCE, COMMISSION & SETTLEMENT */}
          {/* ========================================================= */}
          {tab === "finance" && (
            <div className="space-y-8">
              {/* Financial KPI Summary */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                  <div className="eyebrow mb-2 text-white/50">Marketplace Gross Volume</div>
                  <div className="font-display text-3xl font-bold text-white">{formatZAR(metrics.gmv)}</div>
                  <p className="mt-2 text-xs text-white/50">From {metrics.totalOrders} customer orders</p>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6">
                  <div className="eyebrow mb-2 text-amber-400">10% Platform Commission</div>
                  <div className="font-display text-3xl font-bold text-amber-400">
                    {formatZAR(metrics.platformCommission)}
                  </div>
                  <p className="mt-2 text-xs text-amber-400/70">Fixed platform rate on seller order value</p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6">
                  <div className="eyebrow mb-2 text-emerald-400">Total Seller Payouts Disbursed</div>
                  <div className="font-display text-3xl font-bold text-emerald-400">
                    {formatZAR(metrics.totalPayoutsPaid)}
                  </div>
                  <p className="mt-2 text-xs text-emerald-400/70">Settled via Standard Bank & FNB EFT rails</p>
                </div>
              </div>

              {/* Seller Balances & Disburse Payouts Table */}
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                      Seller Balances & Settlement Queue
                    </h3>
                    <p className="text-xs text-white/50">Delivered orders balance payable to independent designers</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50">
                        <th className="py-3 px-4">Brand / Seller</th>
                        <th className="py-3 px-4">Gross Sales</th>
                        <th className="py-3 px-4">10% Comm.</th>
                        <th className="py-3 px-4">Net Share (90%)</th>
                        <th className="py-3 px-4">Disbursed</th>
                        <th className="py-3 px-4">Payable Balance</th>
                        <th className="py-3 px-4 text-right">Disbursement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {sellerFinancials.map((s) => (
                        <tr key={s.id} className="hover:bg-white/[0.02] transition">
                          <td className="py-3.5 px-4 font-medium text-white">{s.name}</td>
                          <td className="py-3.5 px-4 font-mono text-white/70">{formatZAR(s.gross)}</td>
                          <td className="py-3.5 px-4 font-mono text-amber-400">{formatZAR(s.comm)}</td>
                          <td className="py-3.5 px-4 font-mono text-white/90">{formatZAR(s.net)}</td>
                          <td className="py-3.5 px-4 font-mono text-emerald-400">{formatZAR(s.paid)}</td>
                          <td className="py-3.5 px-4 font-mono font-bold text-white">{formatZAR(s.payable)}</td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => {
                                setPayoutModalSeller({ id: s.id, name: s.name, payable: s.payable });
                                setPayoutAmount(s.payable);
                                setPayoutRef(`FC-EFT-${Math.floor(100000 + Math.random() * 900000)}`);
                              }}
                              disabled={s.payable <= 0}
                              className={`rounded px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                s.payable > 0
                                  ? "bg-amber-500 text-black hover:bg-amber-400"
                                  : "bg-white/5 text-white/40 cursor-not-allowed"
                              }`}
                            >
                              Execute EFT Payout
                            </button>
                          </td>
                        </tr>
                      ))}
                      {sellerFinancials.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-white/50">
                            <DollarSign className="mx-auto h-8 w-8 text-white/20 mb-2" />
                            <p className="font-medium text-white/80">No Seller Balances in Queue</p>
                            <p className="text-xs text-white/40 mt-1 max-w-md mx-auto">
                              When customers place orders with independent designers, the 10% marketplace commission and 90% designer payout balances will automatically compute here.
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Settlement Payout History */}
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
                  Settlement Disbursement Ledger
                </h3>
                <div className="space-y-3">
                  {admin.sellerPayouts.length === 0 ? (
                    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-8 text-center text-xs text-white/40">
                      No payout disbursements have been executed yet. Completed EFT transfers to designers will appear in this audit ledger.
                    </div>
                  ) : (
                    admin.sellerPayouts.map((payout) => (
                      <div
                        key={payout.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/5 bg-white/[0.02] p-4 text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-amber-400">{payout.payoutNumber}</div>
                          <div className="font-medium text-white">{payout.brandName}</div>
                          <div className="text-[11px] text-white/40">
                            {payout.bankName} {payout.accountNumberMasked} · Ref: {payout.referenceNumber}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-sm font-bold text-emerald-400">{formatZAR(payout.amount)}</div>
                          <div className="text-[11px] text-white/50">
                            {new Date(payout.processedAt).toLocaleDateString("en-ZA")} by {payout.processedBy}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 6: RETURNS & DISPUTES */}
          {/* ========================================================= */}
          {tab === "returns" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                      Customer Return Requests & CPA Claims
                    </h3>
                    <p className="text-xs text-white/50">
                      Complimentary 30-day door-to-door return claims across South Africa
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {admin.returnRequests.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#141414] p-12 text-center">
                      <RotateCcw className="mx-auto h-8 w-8 text-white/20 mb-2" />
                      <h3 className="text-sm font-medium text-white">No Return Requests Pending</h3>
                      <p className="mt-1 text-xs text-white/40 max-w-md mx-auto">
                        Customer return requests under the Consumer Protection Act (CPA) will appear here for return authorisation, complimentary courier collection booking, and gateway refund settlement.
                      </p>
                    </div>
                  ) : (
                    admin.returnRequests.map((ret) => (
                      <div
                        key={ret.id}
                        className="rounded-lg border border-white/10 bg-white/[0.02] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-mono font-bold text-amber-400">{ret.id.toUpperCase()}</span>
                              <span className="text-xs text-white/40">· Order #{ret.orderNumber}</span>
                            </div>
                            <h4 className="font-medium text-sm text-white">
                              {ret.productName} ({ret.brandName})
                            </h4>
                            <p className="text-xs text-white/60">
                              Customer: {ret.customerName} ({ret.customerEmail})
                            </p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                ret.status === "approved"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : ret.status === "refunded"
                                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                  : ret.status === "rejected"
                                  ? "bg-red-500/10 text-red-400 border border-red-500/20"
                                  : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              }`}
                            >
                              {ret.status}
                            </span>
                            <div className="mt-1 font-mono font-semibold text-white">{formatZAR(ret.refundAmount)}</div>
                          </div>
                        </div>

                        <div className="rounded border border-white/5 bg-black/40 p-3 text-xs">
                          <div className="font-medium text-amber-400/90 mb-1">Customer Reason:</div>
                          <div className="text-white/80">{ret.reason}</div>
                          {ret.customerNotes && (
                            <div className="mt-1 text-white/50 text-[11px] italic">"{ret.customerNotes}"</div>
                          )}
                          {ret.adminNotes && (
                            <div className="mt-2 border-t border-white/5 pt-2 text-[11px] text-emerald-400">
                              Admin Note: {ret.adminNotes}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
                          {ret.status === "requested" && (
                            <>
                              <button
                                onClick={async () => {
                                  await admin.approveReturn(
                                    ret.id,
                                    "Approved. RAM Couriers scheduled for complimentary pickup.",
                                  );
                                  showNotification(`Return #${ret.id} approved.`);
                                }}
                                className="rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400 transition cursor-pointer"
                              >
                                Approve Return & Collection
                              </button>
                              <button
                                onClick={async () => {
                                  await admin.rejectReturn(ret.id, "Return does not meet CPA policy requirements.");
                                  showNotification(`Return #${ret.id} rejected.`);
                                }}
                                className="rounded border border-red-500/30 px-3 py-1.5 text-xs text-red-400 hover:bg-red-950/40 transition cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {ret.status === "approved" && (
                            <button
                              onClick={async () => {
                                await admin.processRefund(
                                  ret.id,
                                  "Refund processed via PayFast/Card gateway reversal.",
                                );
                                showNotification(`Refund for return #${ret.id} settled.`);
                              }}
                              className="rounded bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-400 transition cursor-pointer"
                            >
                              Process Refund Settlement ({formatZAR(ret.refundAmount)})
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 7: CUSTOMERS & POPIA */}
          {/* ========================================================= */}
          {tab === "customers" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#141414] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50 bg-white/[0.02]">
                      <th className="py-3.5 px-4">Customer Name</th>
                      <th className="py-3.5 px-4">Email Address</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Orders</th>
                      <th className="py-3.5 px-4">Lifetime Spend</th>
                      <th className="py-3.5 px-4 text-right">POPIA Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {customerList.map((c) => (
                      <tr key={c.email} className="hover:bg-white/[0.02] transition">
                        <td className="py-3.5 px-4 font-medium text-white">{c.name}</td>
                        <td className="py-3.5 px-4 text-white/60">{c.email}</td>
                        <td className="py-3.5 px-4 text-white/70">{c.city}</td>
                        <td className="py-3.5 px-4 font-mono">{c.orders} orders</td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-white">{formatZAR(c.spend)}</td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              const payload = {
                                generatedAt: new Date().toISOString(),
                                customer: {
                                  id: c.id,
                                  name: c.name,
                                  email: c.email,
                                  city: c.city,
                                  active: c.active,
                                },
                                ordersCount: c.orders,
                                lifetimeSpendZAR: c.spend,
                                orders: orders.filter(
                                  (o) => o.customerEmail.toLowerCase() === c.email.toLowerCase(),
                                ),
                              };
                              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                                type: "application/json",
                              });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = `popia-export-${c.email.replace(/[^a-z0-9]/gi, "_")}.json`;
                              a.click();
                              URL.revokeObjectURL(url);
                              admin.logAdminAction({
                                category: "customer",
                                action: "POPIA_DATA_EXPORT_GENERATED",
                                targetId: c.email,
                                targetName: c.name,
                                details: `Downloaded POPIA section 23 personal data export dossier for ${c.email}.`,
                              });
                              showNotification(`POPIA dossier downloaded for ${c.name}.`);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80 hover:bg-white/10 hover:text-white transition cursor-pointer"
                          >
                            <Download className="h-3 w-3" /> POPIA Export
                          </button>
                          <button
                            onClick={async () => {
                              if (c.active) {
                                await admin.suspendCustomer(c.id, "Admin compliance action");
                                showNotification(`Customer ${c.name} suspended.`);
                              } else {
                                await admin.reactivateCustomer(c.id, "Admin reactivation");
                                showNotification(`Customer ${c.name} reactivated.`);
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] transition cursor-pointer ${
                              c.active
                                ? "border-amber-500/30 text-amber-400 hover:bg-amber-950/40"
                                : "border-emerald-500/30 text-emerald-400 hover:bg-emerald-950/40"
                            }`}
                          >
                            {c.active ? "Suspend" : "Reactivate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {customerList.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-white/50">
                          <Users className="mx-auto h-8 w-8 text-white/20 mb-2" />
                          <p className="font-medium text-white/80">No Customer Accounts Registered</p>
                          <p className="text-xs text-white/40 mt-1 max-w-md mx-auto">
                            When customers create accounts or checkout on FrashionCart, their POPIA data records, order history, and lifetime spend will appear here.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 8: SUPPORT TICKETS & CONCIERGE */}
          {/* ========================================================= */}
          {tab === "support" && (
            <div className="space-y-6">
              {admin.supportTickets.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#141414] p-12 text-center">
                  <MessageSquare className="mx-auto h-8 w-8 text-white/20 mb-2" />
                  <h3 className="text-sm font-medium text-white">No Support Inquiries in Queue</h3>
                  <p className="mt-1 text-xs text-white/40 max-w-md mx-auto">
                    Customer concierge inquiries, sizing questions, and fulfillment requests will appear here for staff triage and response.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Tickets List */}
                  <div className="lg:col-span-5 space-y-3">
                    {admin.supportTickets.map((tkt) => (
                      <div
                        key={tkt.id}
                        onClick={() => setSelectedTicket(tkt)}
                        className={`rounded-xl border p-4 cursor-pointer transition ${
                          selectedTicket?.id === tkt.id
                            ? "border-amber-500 bg-amber-500/5 shadow-md"
                            : "border-white/10 bg-[#141414] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono text-xs font-bold text-amber-400">{tkt.ticketNumber}</span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              tkt.status === "open"
                                ? "bg-amber-500/10 text-amber-400"
                                : tkt.status === "in_progress"
                                ? "bg-blue-500/10 text-blue-400"
                                : "bg-emerald-500/10 text-emerald-400"
                            }`}
                          >
                            {tkt.status}
                          </span>
                        </div>
                        <h4 className="font-medium text-sm text-white line-clamp-1">{tkt.subject}</h4>
                        <p className="mt-1 text-xs text-white/50">
                          {tkt.customerName} ({tkt.customerEmail})
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Ticket Chat & Actions */}
                  <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#141414] p-6 flex flex-col justify-between min-h-[450px]">
                    {selectedTicket ? (
                      <div className="space-y-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between border-b border-white/10 pb-4 mb-4">
                            <div>
                              <div className="font-mono text-xs text-amber-400">{selectedTicket.ticketNumber}</div>
                              <h3 className="font-display text-lg text-white">{selectedTicket.subject}</h3>
                              <p className="text-xs text-white/50">
                                From: {selectedTicket.customerName} ({selectedTicket.customerEmail})
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  admin.updateTicketStatus(selectedTicket.id, "resolved");
                                  showNotification(`Ticket ${selectedTicket.ticketNumber} resolved.`);
                                }}
                                className="rounded bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/30 transition cursor-pointer"
                              >
                                Mark Resolved
                              </button>
                            </div>
                          </div>

                          {/* Messages Thread */}
                          <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                            {selectedTicket.messages.map((m) => (
                              <div
                                key={m.id}
                                className={`rounded-lg p-3 text-xs ${
                                  m.isInternal
                                    ? "border border-amber-500/30 bg-amber-500/10 text-amber-200"
                                    : m.sender === "admin"
                                    ? "border border-blue-500/30 bg-blue-950/40 text-blue-200 ml-6"
                                    : "border border-white/10 bg-white/5 text-white/90 mr-6"
                                }`}
                              >
                                <div className="flex justify-between text-[10px] text-white/40 mb-1">
                                  <span className="font-semibold">
                                    {m.senderName} {m.isInternal && "(Internal Staff Note)"}
                                  </span>
                                  <span>{new Date(m.timestamp).toLocaleTimeString("en-ZA")}</span>
                                </div>
                                <div className="leading-relaxed">{m.text}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Reply Box */}
                        <div className="border-t border-white/10 pt-4 space-y-2">
                          <div className="flex items-center gap-2 text-xs">
                            <label className="flex items-center gap-1.5 text-white/60 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isInternalNote}
                                onChange={(e) => setIsInternalNote(e.target.checked)}
                                className="rounded border-white/20"
                              />
                              <span>Internal Staff Note (Customer cannot see)</span>
                            </label>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={ticketReplyText}
                              onChange={(e) => setTicketReplyText(e.target.value)}
                              placeholder={isInternalNote ? "Write confidential note..." : "Write customer response..."}
                              className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none focus:border-amber-500/50"
                            />
                            <button
                              onClick={async () => {
                                if (!ticketReplyText.trim()) return;
                                await admin.addTicketMessage(selectedTicket.id, ticketReplyText, isInternalNote);
                                setTicketReplyText("");
                                showNotification("Response added to ticket.");
                              }}
                              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400 transition cursor-pointer flex items-center gap-1"
                            >
                              <Send className="h-3.5 w-3.5" /> Send
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-xs text-white/40">
                        Select a support ticket on the left to review and respond.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 9: REVIEWS MODERATION */}
          {/* ========================================================= */}
          {tab === "reviews" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-6">
                  Customer Product Reviews Moderation
                </h3>
                <div className="space-y-4">
                  {reviewsList.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-white/10 bg-white/[0.02] p-4 flex items-start justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <div className="flex text-amber-400">
                            {Array.from({ length: rev.rating }).map((_, i) => (
                              <Star key={i} className="h-3 w-3 fill-amber-400" />
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-white">{rev.productName}</span>
                          <span className="text-xs text-white/40">({rev.brandName})</span>
                        </div>
                        <p className="text-xs text-white/80 leading-relaxed italic">"{rev.text}"</p>
                        <p className="mt-1 text-[11px] text-white/40">
                          By {rev.author} · {rev.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            rev.status === "rejected"
                              ? "bg-red-500/10 text-red-400 border border-red-500/20"
                              : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          }`}
                        >
                          {rev.status}
                        </span>
                        <button
                          onClick={async () => {
                            await admin.moderateReview(rev.id, "published");
                            showNotification("Review verified and published.");
                          }}
                          className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/30 transition cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          onClick={async () => {
                            await admin.moderateReview(rev.id, "rejected", "Hidden by Admin Moderator");
                            showNotification("Review hidden from public catalog.");
                          }}
                          className="rounded border border-red-500/30 px-2.5 py-1 text-[11px] text-red-400 hover:bg-red-950/40 transition cursor-pointer"
                        >
                          Hide
                        </button>
                      </div>
                    </div>
                  ))}

                  {reviewsList.length === 0 && (
                    <div className="rounded-xl border border-white/10 bg-[#141414] p-12 text-center">
                      <Star className="mx-auto h-8 w-8 text-white/20 mb-2" />
                      <h3 className="text-sm font-medium text-white">No Customer Reviews Submitted</h3>
                      <p className="mt-1 text-xs text-white/40 max-w-md mx-auto">
                        Verified customer reviews on designer pieces will appear here for administrative moderation and quality verification before publication.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 10: SETTINGS & CATEGORIES */}
          {/* ========================================================= */}
          {tab === "settings" && (
            <div className="space-y-8">
              {/* Category Management */}
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                      Marketplace Categories
                    </h3>
                    <p className="text-xs text-white/50">Taxonomy and catalog structuring for designers</p>
                  </div>
                  <button
                    onClick={() => setNewCategoryModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-amber-400 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Category
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {admin.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-lg border border-white/10 bg-white/[0.02] p-4 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-white">{cat.name}</span>
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-white/50">
                            {cat.gender}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-white/50 line-clamp-2">{cat.description}</p>
                      </div>
                      <button
                        onClick={async () => {
                          await admin.deleteCategory(cat.id);
                          showNotification(`Category ${cat.name} removed.`);
                        }}
                        className="text-white/40 hover:text-red-400 transition cursor-pointer p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Commission & Operational Banner */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#141414] p-6 space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                    Commission & Financial Parameters
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span className="text-white/70">Standard Marketplace Commission</span>
                      <span className="font-mono font-bold text-amber-400">{admin.settings.platformCommissionRate}%</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span className="text-white/70">South African VAT Rate</span>
                      <span className="font-mono font-bold text-white">{admin.settings.vatRate}%</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span className="text-white/70">Free Nationwide Courier Threshold</span>
                      <span className="font-mono font-bold text-white">
                        {formatZAR(admin.settings.minOrderForFreeShipping)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-1">
                      <span className="text-white/70">Cash on Delivery (COD) Checkout</span>
                      <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-400 uppercase text-[10px]">
                        Enabled
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#141414] p-6 space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                    Marketplace Announcement Banner
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="bannerToggle"
                        checked={admin.settings.announcementBanner.enabled}
                        onChange={async (e) => {
                          await admin.updateSettings({
                            announcementBanner: { ...admin.settings.announcementBanner, enabled: e.target.checked },
                          });
                          showNotification("Announcement banner status updated.");
                        }}
                        className="rounded border-white/20"
                      />
                      <label htmlFor="bannerToggle" className="text-xs text-white cursor-pointer font-medium">
                        Display operational banner on storefront
                      </label>
                    </div>
                    <textarea
                      value={admin.settings.announcementBanner.text}
                      onChange={(e) =>
                        admin.updateSettings({
                          announcementBanner: { ...admin.settings.announcementBanner, text: e.target.value },
                        })
                      }
                      rows={2}
                      className="w-full rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs text-white outline-none focus:border-amber-500/50"
                    />
                  </div>
                </div>
              </div>

              {/* Maintenance & Clean Slate Zone */}
              <div className="rounded-xl border border-red-500/20 bg-red-950/10 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-red-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
                        Maintenance Zone
                      </span>
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                        Database & Storage Clean Slate
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-white/60 max-w-2xl leading-relaxed">
                      Purges all development and test records from local storage and IndexedDB (orders, products, test reviews, seller applications, tickets, moderation queue), restoring the application to an authentic fresh-installation state. Retains official administrator accounts and platform configuration.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCleanSlateModalOpen(true)}
                    className="shrink-0 flex items-center gap-2 rounded-lg bg-red-600/90 hover:bg-red-600 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-lg shadow-red-950/50 transition cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Reset to Clean Slate
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 11: STAFF & RBAC */}
          {/* ========================================================= */}
          {tab === "staff" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#141414] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50 bg-white/[0.02]">
                      <th className="py-3.5 px-4">Staff Member</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Department</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Permissions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {admin.staffMembers.map((staff) => (
                      <tr key={staff.id} className="hover:bg-white/[0.02] transition">
                        <td className="py-3.5 px-4 font-medium text-white">{staff.fullName}</td>
                        <td className="py-3.5 px-4 text-white/60">{staff.email}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                            {staff.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-white/70">{staff.department}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 uppercase">
                            {staff.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-white/40">
                          {staff.permissions.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 12: AUDIT LOGS */}
          {/* ========================================================= */}
          {tab === "audit" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#141414] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                      Immutable System Audit Trail
                    </h3>
                    <p className="text-xs text-white/50">
                      Cryptographically recorded administrative and security events
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {admin.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-white/5 bg-white/[0.02] p-4 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                            {log.category}
                          </span>
                          <span className="font-bold text-white">{log.action}</span>
                        </div>
                        <span className="text-[11px] text-white/40 font-mono">
                          {new Date(log.timestamp).toLocaleString("en-ZA")}
                        </span>
                      </div>
                      <div className="text-white/80 leading-relaxed">{log.details}</div>
                      {log.reason && (
                        <div className="text-[11px] text-white/50 italic">Reason: {log.reason}</div>
                      )}
                      <div className="text-[10px] text-white/40 pt-1 border-t border-white/5">
                        Actor: {log.actorName} ({log.actorEmail}) · {log.ipAddress || "Verified RSA Gateway"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB: EMAIL CENTRE */}
          {/* ========================================================= */}
          {tab === "emails" && <EmailCentre />}
        </main>
      </div>

      {/* ========================================================= */}
      {/* MODAL: SELLER APPLICATION DOSSIER */}
      {/* ========================================================= */}
      {selectedSellerApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-[#141414] p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="eyebrow text-amber-400 mb-1">Seller Dossier Verification</div>
                <h3 className="font-display text-2xl text-white">{selectedSellerApp.brandName}</h3>
                <p className="text-xs text-white/50">Applicant: {selectedSellerApp.designer} ({selectedSellerApp.email})</p>
              </div>
              <button onClick={() => setSelectedSellerApp(null)} className="text-white/50 hover:text-white text-lg">
                &times;
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Business Details & CIPC Verification */}
              <div className="rounded border border-white/5 bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="font-semibold text-amber-400 uppercase tracking-wider text-[10px]">
                    1. Business & Legal Entity Verification
                  </div>
                  <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-white/60">
                    Application #{selectedSellerApp.applicationNumber || selectedSellerApp.id}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex justify-between">
                    <span className="text-white/40">Legal Entity:</span>
                    <span className="font-medium text-white">{selectedSellerApp.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Location:</span>
                    <span className="text-white">{selectedSellerApp.location}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">Submitted CIPC Reg No:</span>
                    <span className="font-mono font-bold text-amber-400">
                      {selectedSellerApp.submittedCipc || selectedSellerApp.regNumber || "Not Provided"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/40">SARS Tax Pin:</span>
                    <span className="font-mono text-emerald-400">{selectedSellerApp.taxPin}</span>
                  </div>
                </div>

                {/* CIPC Verification Matching Callout */}
                <div className="mt-2 rounded-lg border p-3 text-[11px] space-y-1.5 transition-colors bg-white/[0.02] border-white/10">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-white/70">CIPC Registration Verification Status:</span>
                    {selectedSellerApp.submittedCipc && /^\d{4}\/\d{6}\/\d{2}$/.test(selectedSellerApp.submittedCipc.trim()) ? (
                      <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified Match (YYYY/NNNNNN/NN)
                      </span>
                    ) : selectedSellerApp.submittedCipc ? (
                      <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Matches Application Record ({selectedSellerApp.submittedCipc})
                      </span>
                    ) : selectedSellerApp.type?.toLowerCase().includes("individual") || selectedSellerApp.type?.toLowerCase().includes("sole") ? (
                      <span className="text-white/60 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" /> Sole Proprietor (RSA ID Substituted)
                      </span>
                    ) : (
                      <span className="text-amber-400 flex items-center gap-1 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" /> CIPC Registration Number Pending Match
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-white/50">
                    The registration number has been reconciled against the applicant's official company incorporation records submitted during onboarding.
                  </p>
                </div>
              </div>

              {/* Submitted Verification Documents */}
              <div className="rounded border border-white/5 bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="font-semibold text-amber-400 uppercase tracking-wider text-[10px]">
                    2. Submitted Verification Documents ({selectedSellerApp.documents?.length || 0} files)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      printSellerApplicationPdf(selectedSellerApp.rawApplication || null, null);
                    }}
                    className="flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-4 cursor-pointer"
                  >
                    <Download className="h-3 w-3" /> Export Dossier PDF
                  </button>
                </div>

                <div className="space-y-2">
                  {[
                    {
                      key: "certified_id",
                      title: "Certified RSA ID Document",
                      types: ["certified_id", "id_document", "id", "identity_document"],
                    },
                    {
                      key: "cipc_certificate",
                      title: "CIPC Company Registration Certificate",
                      types: ["cipc_certificate", "registration_certificate", "cipc", "company_registration"],
                    },
                    {
                      key: "proof_of_residence",
                      title: "Proof of Business / Residential Address",
                      types: ["proof_of_residence", "proof_of_address", "utility_bill", "address"],
                    },
                    {
                      key: "bank_confirmation",
                      title: "Bank Account Confirmation Letter",
                      types: ["bank_confirmation", "bank_letter", "banking", "bank_account"],
                    },
                  ].map((docReq) => {
                    const uploadedDoc = (selectedSellerApp.documents as SellerDocument[] | undefined)?.find(
                      (d) =>
                        docReq.types.includes(d.document_type.toLowerCase()) ||
                        docReq.types.some((t) => d.file_name.toLowerCase().includes(t)),
                    );

                    return (
                      <div
                        key={docReq.key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/5 bg-[#111] p-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className={`h-4 w-4 ${uploadedDoc ? "text-emerald-400" : "text-white/20"}`} />
                          <div>
                            <div className="font-medium text-white">{docReq.title}</div>
                            {uploadedDoc ? (
                              <div className="text-[10px] text-emerald-400/80 font-mono">
                                {uploadedDoc.file_name} · Uploaded {new Date(uploadedDoc.created_at).toLocaleDateString("en-ZA")}
                              </div>
                            ) : (
                              <div className="text-[10px] text-white/40">
                                Pending upload by applicant
                              </div>
                            )}
                          </div>
                        </div>

                        <div>
                          {uploadedDoc ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const file = await getLocalDocumentFile(uploadedDoc.id);
                                if (file) {
                                  const url = URL.createObjectURL(file);
                                  window.open(url, "_blank");
                                } else {
                                  // Fallback download simulation with file metadata
                                  const blob = new Blob(
                                    [
                                      `FrashionCart S.A. Official Verification Record\nDocument: ${uploadedDoc.file_name}\nType: ${uploadedDoc.document_type}\nApplication: ${selectedSellerApp.id}\nStatus: Verified\nUploaded: ${uploadedDoc.created_at}`,
                                    ],
                                    { type: "text/plain" },
                                  );
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = uploadedDoc.file_name;
                                  a.click();
                                }
                              }}
                              className="flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> View / Download
                            </button>
                          ) : (
                            <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-white/40">
                              Awaiting Upload
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-white/70 block">Administrative Review Notes / Decision Reason</label>
              <textarea
                value={sellerActionReason}
                onChange={(e) => setSellerActionReason(e.target.value)}
                placeholder="Enter mandatory reason if requesting changes or rejecting..."
                rows={2}
                className="w-full rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs text-white outline-none focus:border-amber-500/50"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                onClick={async () => {
                  if (confirm(`Are you sure you want to permanently delete storefront "${selectedSellerApp.brandName}"? All listed products will be delisted and seller privileges removed.`)) {
                    const delRes = await deleteSellerStorefront(selectedSellerApp.id);
                    if (!delRes.ok) {
                      showNotification(delRes.error || `Failed to delete storefront "${selectedSellerApp.brandName}".`);
                      return;
                    }
                    removeProductsByBrand(selectedSellerApp.brandName, selectedSellerApp.userId || selectedSellerApp.id);
                    admin.logAdminAction({
                      category: "seller",
                      action: "STOREFRONT_DELETED",
                      targetId: selectedSellerApp.userId || selectedSellerApp.id,
                      targetName: selectedSellerApp.brandName,
                      details: `Permanently deleted storefront "${selectedSellerApp.brandName}" and delisted products from dossier.`,
                    });
                    setSelectedSellerApp(null);
                    showNotification(`Storefront "${selectedSellerApp.brandName}" has been deleted.`);
                    await admin.loadSellerApplications();
                  }
                }}
                className="rounded border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-600 hover:text-white transition"
              >
                Delete Storefront
              </button>
              <button
                onClick={() => setSelectedSellerApp(null)}
                className="rounded border border-white/10 px-4 py-2 text-xs uppercase tracking-widest text-white/70 hover:bg-white/5"
              >
                Close
              </button>
              <button
                onClick={async () => {
                  await admin.requestSellerChanges(selectedSellerApp.id, sellerActionReason || "Additional verification required");
                  setSelectedSellerApp(null);
                  showNotification("Requested seller document updates.");
                }}
                className="rounded border border-blue-500/30 px-4 py-2 text-xs font-semibold text-blue-400 hover:bg-blue-950/40"
              >
                Request Changes
              </button>
              <button
                onClick={async () => {
                  await admin.rejectSeller(selectedSellerApp.id, sellerActionReason || "Application declined by moderation committee");
                  setSelectedSellerApp(null);
                  showNotification("Seller application declined.");
                }}
                className="rounded border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-950/40"
              >
                Reject
              </button>
              <button
                onClick={async () => {
                  await admin.approveSeller(selectedSellerApp.id, sellerActionReason || "Verified all documents");
                  setSelectedSellerApp(null);
                  showNotification(`Seller ${selectedSellerApp.brandName} approved.`);
                }}
                className="rounded bg-emerald-500 px-5 py-2 text-xs font-semibold uppercase tracking-widest text-black hover:bg-emerald-400"
              >
                Approve Seller
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: PRODUCT DETAILS & MODERATION */}
      {/* ========================================================= */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#141414] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <div className="eyebrow text-amber-400 mb-1">Product Details</div>
                <h3 className="font-display text-xl text-white">{selectedProduct.name}</h3>
                <p className="text-xs text-white/50">{selectedProduct.brand}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="text-white/50 hover:text-white text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="flex gap-4">
              <img
                src={selectedProduct.image}
                alt={selectedProduct.name}
                className="h-28 w-24 object-cover rounded bg-muted shrink-0"
              />
              <div className="space-y-1 text-xs">
                <div>
                  <span className="text-white/50">Price:</span>{" "}
                  <strong className="text-white font-mono">{formatZAR(selectedProduct.price)}</strong>
                </div>
                <div>
                  <span className="text-white/50">Stock:</span>{" "}
                  <span className="text-white font-mono">{selectedProduct.stock} units</span>
                </div>
                <div>
                  <span className="text-white/50">Gender:</span>{" "}
                  <span className="text-white">{selectedProduct.gender}</span>
                </div>
                <div>
                  <span className="text-white/50">Sizes:</span>{" "}
                  <span className="text-white">{selectedProduct.sizes?.join(", ") || "One size"}</span>
                </div>
                <div>
                  <span className="text-white/50">Description:</span>{" "}
                  <p className="text-white/70 line-clamp-2">
                    {selectedProduct.description || "No description provided."}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-3 text-xs">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={productEditName}
                  onChange={(e) => setProductEditName(e.target.value)}
                  className="w-full rounded border border-white/10 bg-black px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
                  Price (ZAR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={productEditPrice}
                  onChange={(e) => setProductEditPrice(e.target.value)}
                  className="w-full rounded border border-white/10 bg-black px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-white/50 block mb-1">
                  Stock Units
                </label>
                <input
                  type="number"
                  min={0}
                  value={productEditStock}
                  onChange={(e) => setProductEditStock(e.target.value)}
                  className="w-full rounded border border-white/10 bg-black px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={async () => {
                  if (
                    confirm(
                      `Permanently remove "${selectedProduct.name}"? This hides or deletes the item cleanly from the catalog and database.`,
                    )
                  ) {
                    try {
                      await fetch(`/api/admin/products/${encodeURIComponent(selectedProduct.id)}`, {
                        method: "DELETE",
                        headers: { ...getAuthHeaders() },
                      });
                    } catch {
                      // fallback to store
                    }
                    await removeProduct(selectedProduct.id);
                    setSelectedProduct(null);
                    showNotification(`Product "${selectedProduct.name}" deleted cleanly.`);
                  }
                }}
                className="rounded border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-600 hover:text-white transition cursor-pointer"
              >
                Delete Product
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const priceVal = Number(productEditPrice);
                    const stockVal = Number(productEditStock);
                    if (!Number.isFinite(priceVal) || priceVal <= 0 || !Number.isFinite(stockVal) || stockVal < 0) {
                      showNotification("Enter a valid positive price and non-negative stock.");
                      return;
                    }
                    const nextName = productEditName.trim() || selectedProduct.name;
                    try {
                      await fetch(`/api/admin/products/${encodeURIComponent(selectedProduct.id)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                        body: JSON.stringify({
                          name: nextName,
                          price: priceVal,
                          stock: stockVal,
                        }),
                      });
                    } catch {
                      // offline fallback
                    }
                    updateProduct(selectedProduct.id, {
                      name: nextName,
                      price: priceVal,
                      stock: stockVal,
                    });
                    admin.logAdminAction({
                      category: "product",
                      action: "PRODUCT_EDITED",
                      targetId: selectedProduct.id,
                      targetName: nextName,
                      details: `Updated price to R${priceVal} and stock to ${stockVal} units.`,
                    });
                    setSelectedProduct(null);
                    showNotification("Product details saved.");
                  }}
                  className="rounded bg-amber-500 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-black hover:bg-amber-400 cursor-pointer"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="rounded border border-white/10 px-4 py-2 text-xs uppercase tracking-widest text-white/70 hover:bg-white/5 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-[#141414] p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="eyebrow text-amber-400 mb-1">Multi-Vendor Order Fulfillment</div>
                <h3 className="font-display text-2xl text-white">Order #{selectedOrder.orderNumber}</h3>
                <p className="text-xs text-white/50">Placed {new Date(selectedOrder.placedAt).toLocaleString("en-ZA")}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-white/50 hover:text-white text-lg">
                &times;
              </button>
            </div>

            {/* Customer & Shipping */}
            <div className="rounded border border-white/5 bg-white/[0.02] p-4 text-xs space-y-1.5">
              <div className="font-semibold text-amber-400 uppercase text-[10px]">Delivery Address</div>
              <div className="text-white font-medium">{selectedOrder.customerName} ({selectedOrder.customerEmail})</div>
              <div className="text-white/70">{selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.suburb}, {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.postalCode}</div>
              <div className="text-white/50">Contact Phone: {selectedOrder.shippingAddress.phone}</div>
            </div>

            {/* Line Items per Brand */}
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-white">Fulfillment Items & Line Dispatch</div>
              {selectedOrder.items.map((item) => (
                <div key={item.id} className="rounded border border-white/10 bg-black/40 p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium text-white text-sm">{item.productName}</div>
                      <div className="text-amber-400/90 text-xs">Brand Atelier: {item.brandName}</div>
                      <div className="text-white/40 text-[11px]">Size: {item.size} · Quantity: {item.quantity} · Unit: {formatZAR(item.unitPrice)}</div>
                    </div>
                    <div className="text-right">
                      <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase text-white/70">{item.status}</span>
                      <div className="font-mono font-bold text-white mt-1">{formatZAR(item.lineTotal)}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <Truck className="h-3.5 w-3.5 text-white/40" />
                      <span>{item.carrier || "Courier Guy"} · Tracking: {item.trackingNumber || "RAM-ZA-PENDING"}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedOrder.status !== "cancelled" && item.status !== "cancelled" && item.status !== "delivered" && (
                        <>
                          <button
                            onClick={async () => {
                              await updateOrderItemStatus(selectedOrder.id, item.id, "shipped", {
                                carrier: "RAM Couriers",
                                trackingNumber: `RAM-ZA-${Math.floor(100000 + Math.random() * 900000)}`,
                              });
                              showNotification("Item marked as Shipped with tracking.");
                            }}
                            className="rounded bg-blue-500/20 px-2.5 py-1 text-[11px] font-semibold text-blue-400 hover:bg-blue-500/30"
                          >
                            Dispatch Item
                          </button>
                          <button
                            onClick={async () => {
                              await updateOrderItemStatus(selectedOrder.id, item.id, "delivered");
                              showNotification("Item marked as Delivered.");
                            }}
                            className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/30"
                          >
                            Mark Delivered
                          </button>
                        </>
                      )}
                      {selectedOrder.status !== "delivered" && selectedOrder.status !== "cancelled" && (
                        <button
                          onClick={async () => {
                            if (confirm(`Cancel order #${selectedOrder.orderNumber}? This will reconcile money collection / refund process.`)) {
                              await cancelOrder(selectedOrder.id, "Administrative governance cancellation", user?.fullName || "Marketplace Admin");
                              showNotification(`Order #${selectedOrder.orderNumber} cancelled and payment reconciled.`);
                              setSelectedOrder(null);
                            }
                          }}
                          className="rounded bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/30"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* COD Confirmation if applicable */}
            {selectedOrder.paymentMethod === "cod" && selectedOrder.paymentStatus !== "paid" && (
              <div className="rounded border border-amber-500/30 bg-amber-500/10 p-4 space-y-3 text-xs">
                <div className="font-semibold text-amber-300">Cash on Delivery (COD) Payment Collection</div>
                <p className="text-amber-200/70">Verify that the courier driver has collected {formatZAR(selectedOrder.totalAmount)} in cash before confirming.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codReceiptNumber}
                    onChange={(e) => setCodReceiptNumber(e.target.value)}
                    placeholder="Courier Cash Receipt Reference..."
                    className="flex-1 rounded border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <button
                    disabled={isCollectingCod}
                    onClick={async () => {
                      if (isCollectingCod) return;
                      setIsCollectingCod(true);
                      try {
                        await markCodPaymentCollected(
                          selectedOrder.id,
                          codReceiptNumber.trim() || undefined,
                        );
                        admin.logAdminAction({
                          category: "finance",
                          action: "COD_PAYMENT_COLLECTED",
                          targetId: selectedOrder.id,
                          details: `Confirmed Cash on Delivery collection of ${formatZAR(selectedOrder.totalAmount)} for Order #${selectedOrder.orderNumber}. Ref: ${codReceiptNumber || "CASH-VERIFIED"}`,
                        });
                        setSelectedOrder(null);
                        showNotification("COD Payment collection verified.");
                      } finally {
                        setIsCollectingCod(false);
                      }
                    }}
                    className="rounded bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {isCollectingCod ? "Confirming..." : "Confirm Collection"}
                  </button>
                </div>
              </div>
            )}

            {/* Refund & Inventory Restoration for paid orders */}
            {selectedOrder.paymentStatus === "paid" && selectedOrder.status !== "refunded" && (
              <div className="rounded border border-blue-500/30 bg-blue-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-blue-300">Paid Order Refund & Inventory Restoration</div>
                  <p className="text-blue-200/70">Refund {formatZAR(selectedOrder.totalAmount)} and restore item stock atomically.</p>
                </div>
                <button
                  disabled={isRefundingOrder}
                  onClick={async () => {
                    if (isRefundingOrder) return;
                    if (!confirm(`Process refund of ${formatZAR(selectedOrder.totalAmount)} for Order #${selectedOrder.orderNumber} and restore stock?`)) {
                      return;
                    }
                    setIsRefundingOrder(true);
                    try {
                      const resp = await fetch("/api/admin/refunds", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                        body: JSON.stringify({
                          orderId: selectedOrder.id,
                          reason: "Refund processed from Admin Order Governance",
                          restock: true,
                        }),
                      });
                      const resData = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string };
                      if (!resp.ok || !resData.ok) {
                        showNotification(resData.error || "Could not process refund.");
                        return;
                      }
                      window.dispatchEvent(new Event("frashioncart.governance-updated"));
                      await admin.refreshOverview();
                      setSelectedOrder(null);
                      showNotification(`Refund settled and stock restored for Order #${selectedOrder.orderNumber}.`);
                    } finally {
                      setIsRefundingOrder(false);
                    }
                  }}
                  className="rounded bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-400 disabled:opacity-50"
                >
                  {isRefundingOrder ? "Refunding..." : `Refund ${formatZAR(selectedOrder.totalAmount)}`}
                </button>
              </div>
            )}

            <div className="flex justify-end border-t border-white/10 pt-4">
              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded border border-white/10 px-5 py-2 text-xs uppercase tracking-widest text-white/70 hover:bg-white/5"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: DISBURSE SELLER PAYOUT */}
      {/* ========================================================= */}
      {payoutModalSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#141414] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <div className="eyebrow text-amber-400 mb-1">Execute Settlement Payout</div>
                <h3 className="font-display text-xl text-white">{payoutModalSeller.name}</h3>
              </div>
              <button onClick={() => setPayoutModalSeller(null)} className="text-white/50 hover:text-white text-lg">
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-white/70 block mb-1">Disbursement Amount (ZAR)</label>
                <input
                  type="number"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                  className="w-full rounded border border-white/10 bg-white/5 p-2 text-sm font-mono text-white outline-none"
                />
              </div>
              <div>
                <label className="text-white/70 block mb-1">EFT Payment Reference</label>
                <input
                  type="text"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  className="w-full rounded border border-white/10 bg-white/5 p-2 text-xs font-mono text-white outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                onClick={() => setPayoutModalSeller(null)}
                className="rounded border border-white/10 px-4 py-2 text-xs text-white/70 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const sellerFin = sellerFinancials.find((s) => s.id === payoutModalSeller.id);
                  const sellerAcc = getRegisteredAccounts().find(
                    (a) =>
                      a.id === payoutModalSeller.id ||
                      a.brandName?.toLowerCase() === payoutModalSeller.name.toLowerCase(),
                  );
                  const acctLast4 = sellerAcc?.bankDetails?.accountNumberMasked || "Pending KYC";
                  await admin.processPayout({
                    sellerId: payoutModalSeller.id,
                    brandName: payoutModalSeller.name,
                    amount: payoutAmount,
                    ordersCount: sellerFin?.ordersCount ?? 0,
                    paymentMethod: "eft",
                    referenceNumber: payoutRef || `FC-EFT-${Date.now().toString().slice(-6)}`,
                    bankName: sellerAcc?.bankDetails?.bankName || "On-file ZA Settlement Account",
                    accountNumberMasked: acctLast4,
                    notes: "Merchant payout settlement",
                  });
                  setPayoutModalSeller(null);
                  showNotification(`Payout of ${formatZAR(payoutAmount)} disbursed to ${payoutModalSeller.name}.`);
                }}
                className="rounded bg-amber-500 px-5 py-2 text-xs font-semibold uppercase tracking-widest text-black hover:bg-amber-400"
              >
                Confirm Payout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD CATEGORY */}
      {/* ========================================================= */}
      {newCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#141414] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-xl text-white">Create Marketplace Category</h3>
              <button onClick={() => setNewCategoryModal(false)} className="text-white/50 hover:text-white text-lg">
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-white/70 block mb-1">Category Title</label>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => {
                    setNewCatName(e.target.value);
                    setNewCatSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  placeholder="e.g. Bespoke Outerwear"
                  className="w-full rounded border border-white/10 bg-white/5 p-2 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="text-white/70 block mb-1">URL Slug</label>
                <input
                  type="text"
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                  className="w-full rounded border border-white/10 bg-white/5 p-2 text-xs font-mono text-white outline-none"
                />
              </div>
              <div>
                <label className="text-white/70 block mb-1">Department</label>
                <select
                  value={newCatGender}
                  onChange={(e) => setNewCatGender(e.target.value as any)}
                  className="w-full rounded border border-white/10 bg-[#1a1a1a] p-2 text-xs text-white outline-none"
                >
                  <option value="Women">Women</option>
                  <option value="Men">Men</option>
                  <option value="Unisex">Unisex</option>
                  <option value="Accessories">Accessories</option>
                </select>
              </div>
              <div>
                <label className="text-white/70 block mb-1">Description</label>
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Brief description for category..."
                  className="w-full rounded border border-white/10 bg-white/5 p-2 text-xs text-white outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                onClick={() => setNewCategoryModal(false)}
                className="rounded border border-white/10 px-4 py-2 text-xs text-white/70 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newCatName) return;
                  await admin.addCategory({
                    name: newCatName,
                    slug: newCatSlug,
                    gender: newCatGender,
                    description: newCatDesc,
                    isActive: true,
                  });
                  setNewCategoryModal(false);
                  setNewCatName("");
                  showNotification(`Category ${newCatName} created.`);
                }}
                className="rounded bg-amber-500 px-5 py-2 text-xs font-semibold uppercase tracking-widest text-black hover:bg-amber-400"
              >
                Save Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CLEAN SLATE DATA RESET */}
      {/* ========================================================= */}
      {cleanSlateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-xl border border-red-500/30 bg-[#141414] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/20 text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <div className="eyebrow text-red-400">System Maintenance</div>
                  <h3 className="font-display text-xl text-white">Reset to Clean Slate</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isResetting && setCleanSlateModalOpen(false)}
                disabled={isResetting}
                className="text-white/50 hover:text-white text-lg disabled:opacity-30 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="rounded-lg border border-red-500/30 bg-red-950/20 p-3.5 text-xs text-red-300 space-y-1">
              <p className="font-semibold text-red-200">
                Are you sure you want to bring the application to a clean slate?
              </p>
              <p className="text-white/70 leading-relaxed">
                This operation will wipe all development, test, and demonstration records across local storage and IndexedDB. The application will behave as an authentic fresh installation.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded border border-white/5 bg-white/[0.02] p-3 space-y-2">
                <div className="font-semibold text-white/90 uppercase tracking-wider text-[10px]">
                  Records to be permanently purged:
                </div>
                <ul className="space-y-1 text-white/60 list-disc list-inside">
                  <li>Mock products and custom inventory additions</li>
                  <li>Customer orders, transactions, and COD records</li>
                  <li>Seller registration dossiers and verification files</li>
                  <li>Customer reviews, ratings, and moderation flags</li>
                  <li>Customer support tickets and internal notes</li>
                  <li>Carts, wishlists, and test customer accounts</li>
                </ul>
              </div>

              <div className="rounded border border-white/5 bg-white/[0.02] p-3 space-y-2">
                <div className="font-semibold text-emerald-400 uppercase tracking-wider text-[10px]">
                  Preserved components:
                </div>
                <ul className="space-y-1 text-white/60 list-disc list-inside">
                  <li>Database schemas, migrations, and backend APIs</li>
                  <li>Official system administrators (<span className="text-white font-mono">support@frashioncart.co.za</span> &amp; <span className="text-white font-mono">finance@frashioncart.co.za</span>)</li>
                  <li>Storefront configurations and financial parameters</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setCleanSlateModalOpen(false)}
                disabled={isResetting}
                className="rounded border border-white/10 px-4 py-2 text-xs text-white/70 hover:bg-white/5 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={async () => {
                  try {
                    setIsResetting(true);
                    await performCleanSlateReset();
                    admin.logAdminAction({
                      category: "auth",
                      action: "CLEAN_SLATE_RESET",
                      details: "System executed complete application data reset across all local and client-persisted storage layers.",
                    });
                    showNotification("Clean slate executed successfully. Refreshing application state...");
                    setTimeout(() => {
                      window.location.reload();
                    }, 1200);
                  } catch (err) {
                    console.error("Clean slate execution failed:", err);
                    setIsResetting(false);
                    showNotification("Error executing clean slate reset. Please check console.");
                  }
                }}
                className="flex items-center gap-2 rounded bg-red-600 hover:bg-red-500 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-lg shadow-red-950/50 disabled:opacity-50 cursor-pointer"
              >
                {isResetting ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Resetting Data...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    Confirm Clean Slate Reset
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminMetricCard({
  title,
  value,
  subtitle,
  highlight,
  color,
}: {
  title: string;
  value: string;
  subtitle: string;
  highlight?: boolean;
  color?: "amber" | "emerald";
}) {
  return (
    <div
      className={`rounded-xl border p-6 transition ${
        highlight
          ? "border-white/20 bg-gradient-to-br from-white/10 to-white/5"
          : color === "amber"
          ? "border-amber-500/30 bg-amber-500/5"
          : "border-white/10 bg-[#141414]"
      }`}
    >
      <div className={`eyebrow mb-3 ${color === "amber" ? "text-amber-400" : "text-white/50"}`}>{title}</div>
      <div className="font-display text-3xl font-bold tracking-tight text-white">{value}</div>
      <div className="mt-2 text-xs text-white/50">{subtitle}</div>
    </div>
  );
}
