import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth, type Role, type User } from "./auth-store";
import { useOrders, type Order, type OrderItem, type OrderStatus, type PaymentStatus } from "./orders-store";
import { useProducts } from "./products-store";
import {
  listLocalSellerApplications,
  updateLocalSellerApplication,
  type AdminSellerApplication,
  type SellerApplicationStatus,
} from "./seller-applications";
import { getProductReviews, type ProductReview } from "./reviews";
import { useEmailCentre } from "./email-store";
import type { Product } from "./mock-data";

export type AdminAuditCategory =
  | "auth"
  | "seller"
  | "product"
  | "order"
  | "finance"
  | "return"
  | "customer"
  | "support"
  | "review"
  | "settings"
  | "staff";

export type AdminAuditLog = {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: Role;
  category: AdminAuditCategory;
  action: string;
  targetId?: string;
  targetName?: string;
  details: string;
  reason?: string;
  ipAddress?: string;
};

export type ModerationStatus = "published" | "pending_review" | "rejected" | "suspended";

export type AdminProduct = Product & {
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  moderatedAt?: string;
  moderatedBy?: string;
};

export type ReturnStatus = "requested" | "approved" | "item_received" | "refunded" | "rejected";

export type ReturnRequest = {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  itemId: string;
  productId: string;
  productName: string;
  brandName: string;
  quantity: number;
  refundAmount: number;
  reason: string;
  customerNotes?: string;
  status: ReturnStatus;
  rejectionReason?: string;
  adminNotes?: string;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
};

export type SellerPayout = {
  id: string;
  payoutNumber: string;
  sellerId: string;
  brandName: string;
  amount: number;
  ordersCount: number;
  paymentMethod: "eft" | "bank_transfer" | "payfast_payout";
  referenceNumber: string;
  bankName: string;
  accountNumberMasked: string;
  status: "completed" | "processing" | "on_hold";
  processedAt: string;
  processedBy: string;
  notes?: string;
};

export type LedgerAdjustment = {
  id: string;
  reference: string;
  sellerId: string;
  brandName: string;
  type: "credit" | "debit" | "fee_correction" | "dispute_settlement";
  amount: number;
  reason: string;
  createdAt: string;
  createdBy: string;
};

export type SupportTicket = {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  category: "order" | "delivery" | "return" | "payment" | "seller_inquiry" | "general";
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
  assignedTo?: string;
  orderNumber?: string;
  messages: {
    id: string;
    sender: "customer" | "admin" | "seller" | "system";
    senderName: string;
    text: string;
    timestamp: string;
    isInternal?: boolean;
  }[];
  internalNotes?: string[];
  createdAt: string;
  updatedAt: string;
};

export type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  department: string;
  status: "active" | "suspended";
  permissions: string[];
  lastActive: string;
  createdAt: string;
};

export type MarketplaceCategory = {
  id: string;
  name: string;
  slug: string;
  gender: "Women" | "Men" | "Unisex" | "Accessories";
  description: string;
  isActive: boolean;
};

export type MarketplaceSettings = {
  platformCommissionRate: number; // e.g. 10%
  vatRate: number; // e.g. 15%
  enableCodPayments: boolean;
  minOrderForFreeShipping: number;
  announcementBanner: {
    enabled: boolean;
    text: string;
    type: "info" | "warning" | "gold" | "success";
    linkUrl?: string;
  };
};

const AUDIT_STORAGE_KEY = "frashioncart.admin.audit_logs";
const RETURNS_STORAGE_KEY = "frashioncart.admin.returns";
const PAYOUTS_STORAGE_KEY = "frashioncart.admin.payouts";
const TICKETS_STORAGE_KEY = "frashioncart.admin.tickets";
const STAFF_STORAGE_KEY = "frashioncart.admin.staff";
const MODERATION_STORAGE_KEY = "frashioncart.admin.product_moderation";
const SETTINGS_STORAGE_KEY = "frashioncart.admin.settings";
const CATEGORIES_STORAGE_KEY = "frashioncart.admin.categories";

const SEED_STAFF: StaffMember[] = [
  {
    id: "staff-super-admin",
    fullName: "Chief Operations Executive",
    email: "support@frashioncart.co.za",
    role: "super_admin",
    department: "Executive & Governance",
    status: "active",
    permissions: ["all", "super_admin", "finance", "moderation", "support"],
    lastActive: new Date().toISOString(),
    createdAt: "2026-01-15T08:00:00.000Z",
  },
  {
    id: "staff-moderator",
    fullName: "Fashion Curation & Brand Lead",
    email: "moderator@frashioncart.co.za",
    role: "admin",
    department: "Catalog Curation",
    status: "active",
    permissions: ["seller_review", "product_moderation", "review_moderation"],
    lastActive: "2026-10-10T14:30:00.000Z",
    createdAt: "2026-03-01T08:00:00.000Z",
  },
  {
    id: "staff-finance",
    fullName: "Marketplace Settlement Officer",
    email: "finance@frashioncart.co.za",
    role: "admin",
    department: "Finance & Settlements",
    status: "active",
    permissions: ["finance_view", "payout_process", "refund_approval", "cod_reconciliation"],
    lastActive: "2026-10-10T16:45:00.000Z",
    createdAt: "2026-03-15T08:00:00.000Z",
  },
];

const SEED_CATEGORIES: MarketplaceCategory[] = [
  { id: "cat-1", name: "Dresses & Gowns", slug: "dresses", gender: "Women", description: "Couture evening gowns and contemporary dresses", isActive: true },
  { id: "cat-2", name: "Bespoke Suiting & Tailoring", slug: "suiting", gender: "Men", description: "Hand-tailored South African luxury suits & blazers", isActive: true },
  { id: "cat-3", name: "Artisanal Footwear", slug: "footwear", gender: "Unisex", description: "Handcrafted leather shoes and artisanal loafers", isActive: true },
  { id: "cat-4", name: "Luxury Bags & Leather Goods", slug: "leather-goods", gender: "Unisex", description: "Locally sourced ostrich, bovine, and vegetable-tanned leather bags", isActive: true },
  { id: "cat-5", name: "Heritage Knitwear & Outerwear", slug: "knitwear", gender: "Unisex", description: "Mohair and merino wool knitwear from the Karoo", isActive: true },
  { id: "cat-6", name: "Fine Jewelry & Accessories", slug: "jewelry", gender: "Accessories", description: "Precious metals and artisanal accessories", isActive: true },
];

const SEED_RETURNS: ReturnRequest[] = [
  {
    id: "ret-1001",
    orderId: "ord-seed-1",
    orderNumber: "FC-84920",
    customerId: "cust-thandeka",
    customerName: "Thandeka Mthembu",
    customerEmail: "thandeka.mthembu@gmail.com",
    itemId: "item-1",
    productId: "p1",
    productName: "Structured Silk Blazer",
    brandName: "Rich Mnisi Atelier",
    quantity: 1,
    refundAmount: 4850,
    reason: "Sizing fit is slightly too large at shoulders",
    customerNotes: "Blazer is unworn with original designer tags intact in garment bag.",
    status: "requested",
    requestedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "ret-1002",
    orderId: "ord-seed-2",
    orderNumber: "FC-84918",
    customerId: "cust-lerato",
    customerName: "Lerato Khumalo",
    customerEmail: "lerato.khumalo@icloud.com",
    itemId: "item-2",
    productId: "p4",
    productName: "Sculptural Ochre Tote",
    brandName: "Maxhosa Africa",
    quantity: 1,
    refundAmount: 3400,
    reason: "Incorrect colorway received (ordered Ochre, received Mustard)",
    customerNotes: "Box unopened and pristine.",
    status: "approved",
    adminNotes: "Complimentary RAM courier collection scheduled for pickup.",
    requestedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    resolvedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    resolvedBy: "Chief Operations Executive",
  },
];

const SEED_TICKETS: SupportTicket[] = [
  {
    id: "tkt-201",
    ticketNumber: "TKT-8901",
    customerName: "Sipho Dlamini",
    customerEmail: "sipho.dlamini@investec.co.za",
    subject: "Delivery timeline for custom tailored trousers (Joburg Metro)",
    category: "delivery",
    priority: "medium",
    status: "in_progress",
    assignedTo: "Chief Operations Executive",
    orderNumber: "FC-84925",
    messages: [
      {
        id: "msg-1",
        sender: "customer",
        senderName: "Sipho Dlamini",
        text: "Good day, I ordered the bespoke trousers for an event this Friday in Sandton. Could you please confirm if RAM Couriers has dispatched the parcel?",
        timestamp: new Date(Date.now() - 86400000 * 1).toISOString(),
      },
      {
        id: "msg-2",
        sender: "admin",
        senderName: "Chief Operations Executive",
        text: "Good day Sipho, we have verified with the designer atelier. Your trousers have completed final hand-pressing and the waybill RAM-ZA-992819 will be collected today by 15:00 for next-day morning delivery.",
        timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
    ],
    internalNotes: ["Checked with designer studio manager. Waybill generated."],
    createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: "tkt-202",
    ticketNumber: "TKT-8902",
    customerName: "Anri van der Merwe",
    customerEmail: "anri.vdm@sun.ac.za",
    subject: "Designer fabric swatch request for wedding ensemble",
    category: "seller_inquiry",
    priority: "low",
    status: "open",
    messages: [
      {
        id: "msg-3",
        sender: "customer",
        senderName: "Anri van der Merwe",
        text: "Hello FrashionCart team, is it possible to receive physical silk/linen fabric swatches for the Thebe Magugu tiered gown before placing our bridal order?",
        timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

const SEED_PAYOUTS: SellerPayout[] = [
  {
    id: "pay-101",
    payoutNumber: "PAY-2026-0012",
    sellerId: "seller_rich_mnisi",
    brandName: "Rich Mnisi Atelier",
    amount: 34560,
    ordersCount: 8,
    paymentMethod: "eft",
    referenceNumber: "FC-EFT-991823-RM",
    bankName: "Standard Bank South Africa",
    accountNumberMasked: "••••••••4819",
    status: "completed",
    processedAt: new Date(Date.now() - 86400000 * 6).toISOString(),
    processedBy: "Marketplace Settlement Officer",
    notes: "Bi-weekly seller settlement for completed deliveries.",
  },
  {
    id: "pay-102",
    payoutNumber: "PAY-2026-0013",
    sellerId: "seller_maxhosa",
    brandName: "Maxhosa Africa",
    amount: 49800,
    ordersCount: 11,
    paymentMethod: "eft",
    referenceNumber: "FC-EFT-991824-MX",
    bankName: "First National Bank (FNB)",
    accountNumberMasked: "••••••••9021",
    status: "completed",
    processedAt: new Date(Date.now() - 86400000 * 6).toISOString(),
    processedBy: "Marketplace Settlement Officer",
    notes: "Settlement for Delivered Orders batch #14.",
  },
];

const DEFAULT_SETTINGS: MarketplaceSettings = {
  platformCommissionRate: 10,
  vatRate: 15,
  enableCodPayments: true,
  minOrderForFreeShipping: 1500,
  announcementBanner: {
    enabled: false,
    text: "Official Spring/Summer 2026 Runway Collections now live nationwide across South Africa.",
    type: "gold",
    linkUrl: "/shop",
  },
};

type AdminContextType = {
  auditLogs: AdminAuditLog[];
  returnRequests: ReturnRequest[];
  sellerPayouts: SellerPayout[];
  supportTickets: SupportTicket[];
  staffMembers: StaffMember[];
  categories: MarketplaceCategory[];
  settings: MarketplaceSettings;
  productModeration: Record<string, { status: ModerationStatus; reason?: string; at: string; by: string }>;
  logAdminAction: (params: {
    category: AdminAuditCategory;
    action: string;
    targetId?: string;
    targetName?: string;
    details: string;
    reason?: string;
  }) => void;
  // Seller management
  approveSeller: (applicationId: string, reviewerNotes?: string) => Promise<void>;
  rejectSeller: (applicationId: string, reason: string) => Promise<void>;
  requestSellerChanges: (applicationId: string, reason: string) => Promise<void>;
  // Product moderation
  setProductModeration: (productId: string, status: ModerationStatus, reason?: string) => Promise<void>;
  // Returns & Refunds
  approveReturn: (returnId: string, instructions?: string) => Promise<void>;
  rejectReturn: (returnId: string, reason: string) => Promise<void>;
  processRefund: (returnId: string, notes?: string) => Promise<void>;
  // Payouts & Settlement
  processPayout: (params: {
    sellerId: string;
    brandName: string;
    amount: number;
    ordersCount: number;
    paymentMethod: "eft" | "bank_transfer" | "payfast_payout";
    referenceNumber: string;
    bankName: string;
    accountNumberMasked: string;
    notes?: string;
  }) => Promise<SellerPayout>;
  // Support Tickets
  updateTicketStatus: (ticketId: string, status: SupportTicket["status"]) => Promise<void>;
  assignTicket: (ticketId: string, staffName: string) => Promise<void>;
  addTicketMessage: (ticketId: string, text: string, isInternal?: boolean) => Promise<void>;
  // Categories & Settings
  addCategory: (cat: Omit<MarketplaceCategory, "id">) => Promise<void>;
  updateCategory: (id: string, patch: Partial<MarketplaceCategory>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<MarketplaceSettings>) => Promise<void>;
  // Staff
  addStaffMember: (staff: Omit<StaffMember, "id" | "createdAt" | "lastActive">) => Promise<void>;
  updateStaffMember: (id: string, patch: Partial<StaffMember>) => Promise<void>;
};

const AdminContext = createContext<AdminContextType | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const { user, refreshUser } = useAuth();
  const { orders } = useOrders();
  const { all: products } = useProducts();
  const emailCentre = (() => {
    try {
      return useEmailCentre();
    } catch {
      return null;
    }
  })();

  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [sellerPayouts, setSellerPayouts] = useState<SellerPayout[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [settings, setSettings] = useState<MarketplaceSettings>(DEFAULT_SETTINGS);
  const [productModeration, setProductModerationState] = useState<
    Record<string, { status: ModerationStatus; reason?: string; at: string; by: string }>
  >({});

  // Initialize from storage or seeds
  useEffect(() => {
    try {
      const storedAudit = localStorage.getItem(AUDIT_STORAGE_KEY);
      if (storedAudit) setAuditLogs(JSON.parse(storedAudit));
      else {
        const seedAudit: AdminAuditLog[] = [
          {
            id: "aud-001",
            timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
            actorId: "staff-super-admin",
            actorEmail: "support@frashioncart.co.za",
            actorName: "Chief Operations Executive",
            actorRole: "super_admin",
            category: "auth",
            action: "ADMIN_PROVISIONING",
            details: "Official marketplace root administrator provisioned with full governance privileges.",
          },
          {
            id: "aud-002",
            timestamp: new Date(Date.now() - 86400000 * 4).toISOString(),
            actorId: "staff-super-admin",
            actorEmail: "support@frashioncart.co.za",
            actorName: "Chief Operations Executive",
            actorRole: "super_admin",
            category: "seller",
            action: "SELLER_APPROVAL",
            targetId: "app_rich_mnisi",
            targetName: "Rich Mnisi Atelier",
            details: "Verified CIPC registration, SARS Tax Pin, and certified ID. Approved storefront on marketplace.",
          },
        ];
        setAuditLogs(seedAudit);
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(seedAudit));
      }

      const storedReturns = localStorage.getItem(RETURNS_STORAGE_KEY);
      if (storedReturns) setReturnRequests(JSON.parse(storedReturns));
      else {
        setReturnRequests(SEED_RETURNS);
        localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(SEED_RETURNS));
      }

      const storedPayouts = localStorage.getItem(PAYOUTS_STORAGE_KEY);
      if (storedPayouts) setSellerPayouts(JSON.parse(storedPayouts));
      else {
        setSellerPayouts(SEED_PAYOUTS);
        localStorage.setItem(PAYOUTS_STORAGE_KEY, JSON.stringify(SEED_PAYOUTS));
      }

      const storedTickets = localStorage.getItem(TICKETS_STORAGE_KEY);
      if (storedTickets) setSupportTickets(JSON.parse(storedTickets));
      else {
        setSupportTickets(SEED_TICKETS);
        localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(SEED_TICKETS));
      }

      const storedStaff = localStorage.getItem(STAFF_STORAGE_KEY);
      if (storedStaff) setStaffMembers(JSON.parse(storedStaff));
      else {
        setStaffMembers(SEED_STAFF);
        localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(SEED_STAFF));
      }

      const storedCategories = localStorage.getItem(CATEGORIES_STORAGE_KEY);
      if (storedCategories) setCategories(JSON.parse(storedCategories));
      else {
        setCategories(SEED_CATEGORIES);
        localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(SEED_CATEGORIES));
      }

      const storedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (storedSettings) setSettings(JSON.parse(storedSettings));

      const storedModeration = localStorage.getItem(MODERATION_STORAGE_KEY);
      if (storedModeration) setProductModerationState(JSON.parse(storedModeration));
    } catch (e) {
      console.error("Could not load admin storage", e);
    }
  }, []);

  const logAdminAction: AdminContextType["logAdminAction"] = ({
    category,
    action,
    targetId,
    targetName,
    details,
    reason,
  }) => {
    const actorEmail = user?.email || "support@frashioncart.co.za";
    const actorName = user?.fullName || `${user?.firstName || "Admin"} ${user?.lastName || "Staff"}`.trim();
    const actorRole = user?.role || "super_admin";
    const log: AdminAuditLog = {
      id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorId: user?.id || "admin-system",
      actorEmail,
      actorName,
      actorRole,
      category,
      action,
      targetId,
      targetName,
      details,
      reason,
      ipAddress: "Verified RSA Gateway",
    };
    setAuditLogs((prev) => {
      const next = [log, ...prev];
      try {
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
      } catch (err) {
        console.error("Could not persist audit log", err);
      }
      return next;
    });
  };

  const approveSeller = async (applicationId: string, reviewerNotes?: string) => {
    const app = sellerApplications.find((a) => a.id === applicationId);
    await updateLocalSellerApplication(applicationId, "approved", reviewerNotes);
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_APPLICATION_APPROVED",
      targetId: applicationId,
      details: `Approved seller onboarding application #${applicationId}. Assigned merchant rights.`,
      reason: reviewerNotes,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_app_approved",
        to: app.contactEmail,
        toName: app.businessName,
        variables: {
          applicantName: app.businessName,
          brandName: app.businessName,
          brandSlug: app.brandSlug || applicationId,
          actionUrl: "https://frashioncart.com/seller",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId },
      });
    }
  };

  const rejectSeller = async (applicationId: string, reason: string) => {
    const app = sellerApplications.find((a) => a.id === applicationId);
    await updateLocalSellerApplication(applicationId, "rejected", reason);
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_APPLICATION_REJECTED",
      targetId: applicationId,
      details: `Rejected seller onboarding application #${applicationId}.`,
      reason,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_app_rejected",
        to: app.contactEmail,
        toName: app.businessName,
        variables: {
          applicantName: app.businessName,
          brandName: app.businessName,
          actionDetails: reason || "Does not meet current catalog curation criteria",
          actionUrl: "https://frashioncart.com/seller/application",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId, reason },
      });
    }
  };

  const requestSellerChanges = async (applicationId: string, reason: string) => {
    const app = sellerApplications.find((a) => a.id === applicationId);
    await updateLocalSellerApplication(applicationId, "action_required", reason);
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_CHANGES_REQUESTED",
      targetId: applicationId,
      details: `Requested document/info updates for application #${applicationId}.`,
      reason,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_doc_required",
        to: app.contactEmail,
        toName: app.businessName,
        variables: {
          applicantName: app.businessName,
          brandName: app.businessName,
          actionDetails: reason,
          actionUrl: "https://frashioncart.com/seller/application",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId, reason },
      });
    }
  };

  const setProductModeration: AdminContextType["setProductModeration"] = async (productId, status, reason) => {
    const actorName = user?.fullName || "Admin Moderator";
    const entry = {
      status,
      reason,
      at: new Date().toISOString(),
      by: actorName,
    };
    const next = { ...productModeration, [productId]: entry };
    setProductModerationState(next);
    try {
      localStorage.setItem(MODERATION_STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.error(err);
    }
    logAdminAction({
      category: "product",
      action: `PRODUCT_${status.toUpperCase()}`,
      targetId: productId,
      details: `Product listing status updated to '${status}'.`,
      reason,
    });
  };

  const approveReturn = async (returnId: string, instructions?: string) => {
    const actorName = user?.fullName || "Operations Admin";
    setReturnRequests((prev) => {
      const next = prev.map((r) =>
        r.id === returnId
          ? {
              ...r,
              status: "approved" as ReturnStatus,
              adminNotes: instructions || "Return approved. Waybill generated for courier collection.",
              resolvedAt: new Date().toISOString(),
              resolvedBy: actorName,
            }
          : r,
      );
      try {
        localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "return",
      action: "RETURN_REQUEST_APPROVED",
      targetId: returnId,
      details: `Approved customer return request #${returnId}. Scheduled door-to-door courier retrieval.`,
      reason: instructions,
    });
  };

  const rejectReturn = async (returnId: string, reason: string) => {
    const actorName = user?.fullName || "Operations Admin";
    setReturnRequests((prev) => {
      const next = prev.map((r) =>
        r.id === returnId
          ? {
              ...r,
              status: "rejected" as ReturnStatus,
              rejectionReason: reason,
              resolvedAt: new Date().toISOString(),
              resolvedBy: actorName,
            }
          : r,
      );
      try {
        localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "return",
      action: "RETURN_REQUEST_REJECTED",
      targetId: returnId,
      details: `Rejected customer return request #${returnId} pursuant to CPA return policy regulations.`,
      reason,
    });
  };

  const processRefund = async (returnId: string, notes?: string) => {
    const actorName = user?.fullName || "Finance Admin";
    setReturnRequests((prev) => {
      const next = prev.map((r) =>
        r.id === returnId
          ? {
              ...r,
              status: "refunded" as ReturnStatus,
              adminNotes: notes || "Payment provider refund settled to customer card/bank account.",
              resolvedAt: new Date().toISOString(),
              resolvedBy: actorName,
            }
          : r,
      );
      try {
        localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "finance",
      action: "REFUND_PROCESSED",
      targetId: returnId,
      details: `Completed financial refund reversal for return #${returnId}. Compensating ledger recorded.`,
      reason: notes,
    });
  };

  const processPayout: AdminContextType["processPayout"] = async (params) => {
    const actorName = user?.fullName || "Settlement Officer";
    const payout: SellerPayout = {
      id: `pay-${Date.now().toString(36)}`,
      payoutNumber: `PAY-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      sellerId: params.sellerId,
      brandName: params.brandName,
      amount: params.amount,
      ordersCount: params.ordersCount,
      paymentMethod: params.paymentMethod,
      referenceNumber: params.referenceNumber,
      bankName: params.bankName,
      accountNumberMasked: params.accountNumberMasked,
      status: "completed",
      processedAt: new Date().toISOString(),
      processedBy: actorName,
      notes: params.notes,
    };
    setSellerPayouts((prev) => {
      const next = [payout, ...prev];
      try {
        localStorage.setItem(PAYOUTS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "finance",
      action: "SELLER_PAYOUT_EXECUTED",
      targetId: payout.id,
      targetName: params.brandName,
      details: `Disbursed R${params.amount.toLocaleString("en-ZA")} EFT settlement to ${params.brandName} (${params.bankName} ${params.accountNumberMasked}). Ref: ${params.referenceNumber}`,
      reason: params.notes,
    });
    return payout;
  };

  const updateTicketStatus = async (ticketId: string, status: SupportTicket["status"]) => {
    setSupportTickets((prev) => {
      const next = prev.map((t) =>
        t.id === ticketId ? { ...t, status, updatedAt: new Date().toISOString() } : t,
      );
      try {
        localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "support",
      action: "TICKET_STATUS_UPDATED",
      targetId: ticketId,
      details: `Support ticket #${ticketId} status updated to '${status}'.`,
    });
  };

  const assignTicket = async (ticketId: string, staffName: string) => {
    setSupportTickets((prev) => {
      const next = prev.map((t) =>
        t.id === ticketId ? { ...t, assignedTo: staffName, updatedAt: new Date().toISOString() } : t,
      );
      try {
        localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "support",
      action: "TICKET_ASSIGNED",
      targetId: ticketId,
      details: `Support ticket #${ticketId} assigned to staff member ${staffName}.`,
    });
  };

  const addTicketMessage = async (ticketId: string, text: string, isInternal = false) => {
    const actorName = user?.fullName || "Support Concierge";
    setSupportTickets((prev) => {
      const next = prev.map((t) => {
        if (t.id !== ticketId) return t;
        const msg = {
          id: `msg-${Date.now().toString(36)}`,
          sender: "admin" as const,
          senderName: actorName,
          text,
          timestamp: new Date().toISOString(),
          isInternal,
        };
        return {
          ...t,
          messages: [...t.messages, msg],
          updatedAt: new Date().toISOString(),
        };
      });
      try {
        localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "support",
      action: isInternal ? "TICKET_NOTE_ADDED" : "TICKET_REPLY_SENT",
      targetId: ticketId,
      details: isInternal
        ? `Added internal staff note to ticket #${ticketId}.`
        : `Sent customer response on ticket #${ticketId}.`,
    });
  };

  const addCategory = async (cat: Omit<MarketplaceCategory, "id">) => {
    const category: MarketplaceCategory = {
      ...cat,
      id: `cat-${Date.now().toString(36)}`,
    };
    setCategories((prev) => {
      const next = [...prev, category];
      try {
        localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "settings",
      action: "CATEGORY_CREATED",
      targetId: category.id,
      targetName: category.name,
      details: `Created new marketplace catalog category '${category.name}' (${category.gender}).`,
    });
  };

  const updateCategory = async (id: string, patch: Partial<MarketplaceCategory>) => {
    setCategories((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...patch } : c));
      try {
        localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "settings",
      action: "CATEGORY_UPDATED",
      targetId: id,
      details: `Updated category #${id} attributes.`,
    });
  };

  const deleteCategory = async (id: string) => {
    setCategories((prev) => {
      const next = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "settings",
      action: "CATEGORY_DELETED",
      targetId: id,
      details: `Removed category #${id} from marketplace taxonomy.`,
    });
  };

  const updateSettings = async (patch: Partial<MarketplaceSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "settings",
      action: "MARKETPLACE_CONFIG_UPDATED",
      details: `Updated platform configuration: ${Object.keys(patch).join(", ")}.`,
    });
  };

  const addStaffMember = async (staff: Omit<StaffMember, "id" | "createdAt" | "lastActive">) => {
    const member: StaffMember = {
      ...staff,
      id: `staff-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };
    setStaffMembers((prev) => {
      const next = [...prev, member];
      try {
        localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "staff",
      action: "STAFF_INVITED",
      targetId: member.id,
      targetName: member.fullName,
      details: `Provisioned internal staff profile for ${member.fullName} (${member.email}) with role '${member.role}'.`,
    });
  };

  const updateStaffMember = async (id: string, patch: Partial<StaffMember>) => {
    setStaffMembers((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      try {
        localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    logAdminAction({
      category: "staff",
      action: "STAFF_UPDATED",
      targetId: id,
      details: `Updated staff permissions/status for #${id}.`,
    });
  };

  return (
    <AdminContext.Provider
      value={{
        auditLogs,
        returnRequests,
        sellerPayouts,
        supportTickets,
        staffMembers,
        categories,
        settings,
        productModeration,
        logAdminAction,
        approveSeller,
        rejectSeller,
        requestSellerChanges,
        setProductModeration,
        approveReturn,
        rejectReturn,
        processRefund,
        processPayout,
        updateTicketStatus,
        assignTicket,
        addTicketMessage,
        addCategory,
        updateCategory,
        deleteCategory,
        updateSettings,
        addStaffMember,
        updateStaffMember,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error("useAdmin must be used within an AdminProvider");
  return context;
}
