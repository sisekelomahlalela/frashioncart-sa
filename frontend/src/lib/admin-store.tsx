import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth, type Role, type User, type BrandStatus, type StoredAccount } from "./auth-store";
import { useOrders, type Order, type OrderItem, type OrderStatus, type PaymentStatus } from "./orders-store";
import { useProducts } from "./products-store";
import {
  listLocalSellerApplications,
  updateLocalSellerApplication,
  type AdminSellerApplication,
  type SellerApplicationStatus,
} from "./seller-applications";
import { getProductReviews, moderateProductReview, type ProductReview } from "./reviews";
import { useOptionalEmailCentre } from "./email-store";
import type { Product } from "./mock-data";
import { upsertRemoteProfile, fetchRemoteReturns, updateRemoteReturnStatus } from "./supabase/service";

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
  customerId?: string;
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
const RETURNS_STORAGE_KEY = "frashioncart.returns";
const LEGACY_RETURNS_STORAGE_KEY = "frashioncart.admin.returns";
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
    id: "staff-finance",
    fullName: "Marketplace Settlement Officer",
    email: "finance@frashioncart.co.za",
    role: "admin",
    department: "Finance & Settlements",
    status: "active",
    permissions: ["finance_view", "payout_process", "refund_approval", "cod_reconciliation"],
    lastActive: new Date().toISOString(),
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

const SEED_RETURNS: ReturnRequest[] = [];
const SEED_TICKETS: SupportTicket[] = [];
const SEED_PAYOUTS: SellerPayout[] = [];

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
  sellerApplications: AdminSellerApplication[];
  loadSellerApplications: () => Promise<void>;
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
  suspendSeller: (sellerId: string, reason?: string) => Promise<void>;
  reactivateSeller: (sellerId: string, notes?: string) => Promise<void>;
  suspendCustomer: (customerId: string, reason?: string) => Promise<void>;
  reactivateCustomer: (customerId: string, notes?: string) => Promise<void>;
  // Product & review moderation
  setProductModeration: (productId: string, status: ModerationStatus, reason?: string) => Promise<void>;
  moderateReview: (reviewId: string, status: "published" | "rejected", reason?: string) => Promise<void>;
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
  const { user, refreshUser, setAccountActiveStatus, getAuthHeaders } = useAuth();
  const { orders, reconcileRefund } = useOrders();
  const { allUnfiltered: products } = useProducts();
  const emailCentre = useOptionalEmailCentre();

  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [sellerPayouts, setSellerPayouts] = useState<SellerPayout[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [settings, setSettings] = useState<MarketplaceSettings>(DEFAULT_SETTINGS);
  const [sellerApplications, setSellerApplications] = useState<AdminSellerApplication[]>([]);
  const [productModeration, setProductModerationState] = useState<
    Record<string, { status: ModerationStatus; reason?: string; at: string; by: string }>
  >({});

  const loadSellerApplications = async () => {
    try {
      const resp = await fetch("/api/seller-applications", {
        headers: { Accept: "application/json", ...getAuthHeaders() },
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          applications?: Array<Record<string, any>>;
        };
        if (data.ok && Array.isArray(data.applications)) {
          const mapped: AdminSellerApplication[] = data.applications.map((a) => ({
            id: a.id,
            profile_id: a.userId,
            application_number: a.applicationNumber,
            status: a.status,
            seller_type: a.sellerType || "individual",
            country: a.country || "South Africa",
            personal_details: a.personalDetails || {},
            business_details: a.businessDetails || {},
            store_details: a.storeDetails || {},
            action_required_reason: a.actionRequiredReason ?? null,
            rejection_reason: a.rejectionReason ?? null,
            applicantName:
              (a.personalDetails?.full_name as string) ||
              (a.storeDetails?.store_name as string) ||
              "Seller Applicant",
            applicantEmail: (a.personalDetails?.email as string) || "",
            submitted_at: a.submittedAt,
            created_at: a.createdAt,
            updated_at: a.updatedAt,
          }));
          setSellerApplications(mapped);
          return;
        }
      }
    } catch {
      // fallback to local apps in offline unit harness
    }
    try {
      const apps = await listLocalSellerApplications();
      setSellerApplications(apps);
    } catch (e) {
      console.error("Could not load seller applications in admin store", e);
    }
  };

  // Initialize from storage or seeds, and listen for live updates
  useEffect(() => {
    void loadSellerApplications();
    const handleUpdate = () => {
      void loadSellerApplications();
    };
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("frashioncart.seller-application-submitted", handleUpdate);
    window.addEventListener("frashioncart.seller-application-updated", handleUpdate);
    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("frashioncart.seller-application-submitted", handleUpdate);
      window.removeEventListener("frashioncart.seller-application-updated", handleUpdate);
    };
  }, []);

  useEffect(() => {
    try {
      const storedAudit = localStorage.getItem(AUDIT_STORAGE_KEY);
      if (storedAudit) setAuditLogs(JSON.parse(storedAudit));
      else {
        const seedAudit: AdminAuditLog[] = [
          {
            id: "aud-001",
            timestamp: new Date().toISOString(),
            actorId: "staff-super-admin",
            actorEmail: "support@frashioncart.co.za",
            actorName: "Chief Operations Executive",
            actorRole: "super_admin",
            category: "auth",
            action: "ADMIN_PROVISIONING",
            details: "Official marketplace root administrator provisioned with full governance privileges.",
          },
        ];
        setAuditLogs(seedAudit);
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(seedAudit));
      }

      const normalizeReturn = (r: any): ReturnRequest => ({
        id: r.id,
        orderId: r.orderId,
        orderNumber: r.orderNumber,
        customerId: r.customerId,
        customerName: r.customerName || (r as any).applicantName || "Marketplace Customer",
        customerEmail: r.customerEmail || (r as any).applicantEmail || "customer@frashioncart.co.za",
        itemId: r.itemId || r.productId || "item-1",
        productId: r.productId,
        productName: r.productName,
        brandName: r.brandName,
        quantity: r.quantity || 1,
        refundAmount: r.refundAmount || 0,
        reason: r.reason || "Product return request",
        customerNotes: r.customerNotes || r.notes,
        status: (r.status === "declined" ? "rejected" : r.status) as ReturnStatus,
        rejectionReason: r.rejectionReason,
        adminNotes: r.adminNotes,
        requestedAt: r.requestedAt || new Date().toISOString(),
        resolvedAt: r.resolvedAt,
        resolvedBy: r.resolvedBy,
      });

      const loadReturnsData = () => {
        try {
          const storedReturns = localStorage.getItem(RETURNS_STORAGE_KEY);
          const legacyReturns = localStorage.getItem(LEGACY_RETURNS_STORAGE_KEY);
          
          let parsed: any[] = [];
          if (storedReturns) {
            try { parsed = JSON.parse(storedReturns); } catch {}
          }
          if (legacyReturns) {
            try {
              const legacyParsed = JSON.parse(legacyReturns);
              if (Array.isArray(legacyParsed)) {
                parsed = [...parsed, ...legacyParsed];
              }
            } catch {}
          }

          const seen = new Set<string>();
          const cleaned = Array.isArray(parsed)
            ? parsed
                .filter(
                  (r) =>
                    r &&
                    !r.id.startsWith("ret-seed-") &&
                    !r.id.startsWith("ret_seed_") &&
                    !r.id.startsWith("ret-100") &&
                    r.id !== "ret-1001" &&
                    r.id !== "ret-1002" &&
                    r.customerId !== "cust-thandeka" &&
                    r.customerId !== "cust-lerato",
                )
                .map(normalizeReturn)
                .filter((r) => {
                  if (seen.has(r.id)) return false;
                  seen.add(r.id);
                  return true;
                })
            : [];

          setReturnRequests(cleaned);
          localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(cleaned));
        } catch (e) {
          console.error("Error reading return requests", e);
          setReturnRequests([]);
        }
      };

      loadReturnsData();

      // Connect remote returns if Supabase is active
      void fetchRemoteReturns().then((remote) => {
        if (remote && remote.length > 0) {
          setReturnRequests((prev) => {
            const map = new Map<string, ReturnRequest>();
            for (const r of remote) {
              map.set(r.id, normalizeReturn(r));
            }
            for (const r of prev) {
              if (!map.has(r.id)) map.set(r.id, r);
            }
            const merged = Array.from(map.values());
            try {
              localStorage.setItem(RETURNS_STORAGE_KEY, JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      });

      const handleReturnSync = () => {
        loadReturnsData();
      };
      window.addEventListener("storage", handleReturnSync);
      window.addEventListener("frashioncart.return-submitted", handleReturnSync);
      window.addEventListener("frashioncart.return-updated", handleReturnSync);

      const storedPayouts = localStorage.getItem(PAYOUTS_STORAGE_KEY);
      if (storedPayouts) {
        const parsed = JSON.parse(storedPayouts) as SellerPayout[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (p) =>
                p &&
                !p.id.startsWith("pay-seed-") &&
                !p.id.startsWith("pay-10") &&
                p.id !== "pay-101" &&
                p.id !== "pay-102" &&
                p.referenceNumber !== "FC-EFT-991823-RM",
            )
          : [];
        setSellerPayouts(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(PAYOUTS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setSellerPayouts([]);
      }

      const storedTickets = localStorage.getItem(TICKETS_STORAGE_KEY);
      if (storedTickets) {
        const parsed = JSON.parse(storedTickets) as SupportTicket[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (t) =>
                t &&
                !t.id.startsWith("tkt-seed-") &&
                !t.id.startsWith("tkt-20") &&
                t.id !== "tkt-201" &&
                t.id !== "tkt-202" &&
                !t.ticketNumber?.startsWith("TKT-890") &&
                t.customerEmail !== "sipho.dlamini@investec.co.za" &&
                t.customerEmail !== "anri.vdm@sun.ac.za",
            )
          : [];
        setSupportTickets(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setSupportTickets([]);
      }

      const handleTicketSync = () => {
        try {
          const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as SupportTicket[];
            if (Array.isArray(parsed)) setSupportTickets(parsed);
          }
        } catch {
          // ignore
        }
      };
      window.addEventListener("frashioncart.tickets-updated", handleTicketSync);

      const storedStaff = localStorage.getItem(STAFF_STORAGE_KEY);
      if (storedStaff) {
        const parsed = JSON.parse(storedStaff) as StaffMember[];
        const validStaff = Array.isArray(parsed)
          ? parsed.filter(
              (s) =>
                s &&
                (s.email === "support@frashioncart.co.za" ||
                  s.email === "finance@frashioncart.co.za") &&
                (s.role as string) !== "moderator",
            )
          : [];
        const finalStaff = validStaff.length >= 2 ? validStaff : SEED_STAFF;
        setStaffMembers(finalStaff);
        if (validStaff.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(finalStaff));
        }
      } else {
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

  // Hydrate authoritative server admin records (payouts, returns, tickets, settings, audit logs) when admin signs in
  useEffect(() => {
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) return;
    void fetch("/api/admin/overview", { headers: { Accept: "application/json", ...getAuthHeaders() } })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          payouts?: SellerPayout[];
          returns?: ReturnRequest[];
          tickets?: SupportTicket[];
          categories?: MarketplaceCategory[];
          staffMembers?: StaffMember[];
          settings?: Partial<MarketplaceSettings>;
          auditLogs?: AdminAuditLog[];
        };
        if (!data.ok) return;
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (Array.isArray(data.staffMembers) && data.staffMembers.length > 0) {
          setStaffMembers((prev) => {
            const map = new Map<string, StaffMember>();
            for (const s of data.staffMembers!) map.set(s.id, s);
            for (const s of prev) if (!map.has(s.id)) map.set(s.id, s);
            return Array.from(map.values());
          });
        }
        if (Array.isArray(data.payouts) && data.payouts.length > 0) {
          setSellerPayouts((prev) => {
            const map = new Map<string, SellerPayout>();
            for (const p of data.payouts!) map.set(p.id, p);
            for (const p of prev) if (!map.has(p.id)) map.set(p.id, p);
            return Array.from(map.values());
          });
        }
        if (Array.isArray(data.returns) && data.returns.length > 0) {
          setReturnRequests((prev) => {
            const map = new Map<string, ReturnRequest>();
            for (const r of data.returns!) map.set(r.id, r);
            for (const r of prev) if (!map.has(r.id)) map.set(r.id, r);
            return Array.from(map.values());
          });
        }
        if (Array.isArray(data.tickets) && data.tickets.length > 0) {
          setSupportTickets((prev) => {
            const map = new Map<string, SupportTicket>();
            for (const t of data.tickets!) map.set(t.id, t);
            for (const t of prev) if (!map.has(t.id)) map.set(t.id, t);
            return Array.from(map.values());
          });
        }
        if (data.settings) {
          setSettings((prev) => ({ ...prev, ...data.settings }));
        }
        if (Array.isArray(data.auditLogs) && data.auditLogs.length > 0) {
          setAuditLogs((prev) => {
            const map = new Map<string, AdminAuditLog>();
            for (const a of data.auditLogs!) map.set(a.id, a);
            for (const a of prev) if (!map.has(a.id)) map.set(a.id, a);
            return Array.from(map.values());
          });
        }
      })
      .catch(() => undefined);
  }, [getAuthHeaders, user?.id, user?.role]);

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

  const approveSeller = async (targetId: string, reviewerNotes?: string) => {
    const apps = await listLocalSellerApplications();
    const app = apps.find((a) => a.id === targetId || a.profile_id === targetId);
    const resolvedAppId = app ? app.id : targetId;

    if (app) {
      await updateLocalSellerApplication(app.id, "approved", reviewerNotes);
    }

    try {
      await fetch(`/api/admin/sellers/${encodeURIComponent(targetId)}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ notes: reviewerNotes }),
      });
    } catch {
      // ignore offline
    }

    try {
      const rawAccounts = localStorage.getItem("frashioncart.accounts");
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts) as StoredAccount[];
        const updated = accounts.map((acc) => {
          if (
            acc.id === targetId ||
            (app && (acc.id === app.profile_id || (app.applicantEmail && acc.email.toLowerCase() === app.applicantEmail.toLowerCase())))
          ) {
            const storeName =
              (app?.store_details?.store_name as string) ||
              (app?.store_details?.brand_name as string) ||
              acc.storeName ||
              acc.brandName ||
              "My Store";
            const updatedAcc: StoredAccount = {
              ...acc,
              role: "seller" as Role,
              sellerStatus: "approved",
              brandStatus: "approved" as BrandStatus,
              storeName,
              brandName: storeName,
              sellerApplicationStatus: "approved",
            };
            void upsertRemoteProfile(updatedAcc);
            return updatedAcc;
          }
          return acc;
        });
        localStorage.setItem("frashioncart.accounts", JSON.stringify(updated));
      }
    } catch (err) {
      console.error("Could not update seller account role", err);
    }

    await loadSellerApplications();
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_APPLICATION_APPROVED",
      targetId,
      details: `Approved seller onboarding #${resolvedAppId}. Assigned merchant rights.`,
      reason: reviewerNotes,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_app_approved",
        to: app.applicantEmail || "support@frashioncart.com",
        toName: (app.store_details?.store_name as string) || app.applicantName,
        variables: {
          applicantName: app.applicantName,
          brandName: (app.store_details?.store_name as string) || app.applicantName,
          brandSlug: (app.store_details?.brand_slug as string) || resolvedAppId,
          actionUrl: "https://frashioncart.com/seller",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId: resolvedAppId },
      });
    }
  };

  const rejectSeller = async (targetId: string, reason: string) => {
    const apps = await listLocalSellerApplications();
    const app = apps.find((a) => a.id === targetId || a.profile_id === targetId);
    const resolvedAppId = app ? app.id : targetId;

    if (app) {
      await updateLocalSellerApplication(app.id, "rejected", reason);
    }

    try {
      await fetch(`/api/admin/sellers/${encodeURIComponent(targetId)}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ reason }),
      });
    } catch {
      // ignore offline
    }

    try {
      const rawAccounts = localStorage.getItem("frashioncart.accounts");
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts) as StoredAccount[];
        const updated = accounts.map((acc) => {
          if (
            acc.id === targetId ||
            (app && (acc.id === app.profile_id || (app.applicantEmail && acc.email.toLowerCase() === app.applicantEmail.toLowerCase())))
          ) {
            const updatedAcc: StoredAccount = {
              ...acc,
              sellerStatus: "rejected",
              brandStatus: "rejected" as BrandStatus,
              sellerApplicationStatus: "rejected",
              sellerApplicationRejectionReason: reason,
            };
            void upsertRemoteProfile(updatedAcc);
            return updatedAcc;
          }
          return acc;
        });
        localStorage.setItem("frashioncart.accounts", JSON.stringify(updated));
      }
    } catch (err) {
      console.error("Could not update seller rejection state", err);
    }

    await loadSellerApplications();
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_APPLICATION_REJECTED",
      targetId,
      details: `Rejected seller onboarding #${resolvedAppId}.`,
      reason,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_app_rejected",
        to: app.applicantEmail || "support@frashioncart.com",
        toName: (app.store_details?.store_name as string) || app.applicantName,
        variables: {
          applicantName: app.applicantName,
          brandName: (app.store_details?.store_name as string) || app.applicantName,
          actionDetails: reason || "Does not meet current catalog curation criteria",
          actionUrl: "https://frashioncart.com/seller/application",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId: resolvedAppId, reason },
      });
    }
  };

  const requestSellerChanges = async (targetId: string, reason: string) => {
    const apps = await listLocalSellerApplications();
    const app = apps.find((a) => a.id === targetId || a.profile_id === targetId);
    const resolvedAppId = app ? app.id : targetId;

    if (app) {
      await updateLocalSellerApplication(app.id, "action_required", reason);
    }

    try {
      await fetch(`/api/admin/sellers/${encodeURIComponent(targetId)}/request-changes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ reason }),
      });
    } catch {
      // ignore offline
    }

    try {
      const rawAccounts = localStorage.getItem("frashioncart.accounts");
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts) as StoredAccount[];
        const updated = accounts.map((acc) => {
          if (
            acc.id === targetId ||
            (app && (acc.id === app.profile_id || (app.applicantEmail && acc.email.toLowerCase() === app.applicantEmail.toLowerCase())))
          ) {
            const updatedAcc: StoredAccount = {
              ...acc,
              sellerApplicationStatus: "action_required",
              sellerApplicationActionReason: reason,
            };
            void upsertRemoteProfile(updatedAcc);
            return updatedAcc;
          }
          return acc;
        });
        localStorage.setItem("frashioncart.accounts", JSON.stringify(updated));
      }
    } catch (err) {
      console.error("Could not update seller changes requested state", err);
    }

    await loadSellerApplications();
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_CHANGES_REQUESTED",
      targetId,
      details: `Requested document/info updates for application #${resolvedAppId}.`,
      reason,
    });

    if (emailCentre && app) {
      void emailCentre.sendTransactionalEmail({
        templateId: "seller_doc_required",
        to: app.applicantEmail || "support@frashioncart.com",
        toName: (app.store_details?.store_name as string) || app.applicantName,
        variables: {
          applicantName: app.applicantName,
          brandName: (app.store_details?.store_name as string) || app.applicantName,
          actionDetails: reason,
          actionUrl: "https://frashioncart.com/seller/application",
          timestamp: new Date().toLocaleString("en-ZA"),
        },
        metadata: { applicationId: resolvedAppId, reason },
      });
    }
  };

  const suspendSeller = async (sellerId: string, reason?: string) => {
    setAccountActiveStatus(sellerId, false, "suspended");
    try {
      await fetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ reason }),
      });
    } catch {
      // ignore offline
    }
    window.dispatchEvent(new Event("frashioncart.governance-updated"));
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_SUSPENDED",
      targetId: sellerId,
      details: `Suspended seller account #${sellerId}; storefront listings hidden from buyer catalog.`,
      reason,
    });
  };

  const reactivateSeller = async (sellerId: string, notes?: string) => {
    setAccountActiveStatus(sellerId, true, "approved");
    try {
      await fetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}/reactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ notes }),
      });
    } catch {
      // ignore offline
    }
    window.dispatchEvent(new Event("frashioncart.governance-updated"));
    await refreshUser();
    logAdminAction({
      category: "seller",
      action: "SELLER_REACTIVATED",
      targetId: sellerId,
      details: `Reactivated seller account #${sellerId}; approved listings restored to buyer catalog.`,
      reason: notes,
    });
  };

  const suspendCustomer = async (customerId: string, reason?: string) => {
    setAccountActiveStatus(customerId, false);
    try {
      await fetch(`/api/admin/users/${encodeURIComponent(customerId)}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ reason }),
      });
    } catch {
      // ignore offline
    }
    window.dispatchEvent(new Event("frashioncart.governance-updated"));
    await refreshUser();
    logAdminAction({
      category: "customer",
      action: "CUSTOMER_SUSPENDED",
      targetId: customerId,
      details: `Suspended buyer account #${customerId} while preserving statutory order audit records.`,
      reason,
    });
  };

  const reactivateCustomer = async (customerId: string, notes?: string) => {
    setAccountActiveStatus(customerId, true);
    try {
      await fetch(`/api/admin/users/${encodeURIComponent(customerId)}/reactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ notes }),
      });
    } catch {
      // ignore offline
    }
    window.dispatchEvent(new Event("frashioncart.governance-updated"));
    await refreshUser();
    logAdminAction({
      category: "customer",
      action: "CUSTOMER_REACTIVATED",
      targetId: customerId,
      details: `Reactivated buyer account #${customerId}.`,
      reason: notes,
    });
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
      window.dispatchEvent(new Event("frashioncart.governance-updated"));
    } catch (err) {
      console.error(err);
    }
    try {
      await fetch(`/api/admin/products/${encodeURIComponent(productId)}/moderation`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ status, reason }),
      });
    } catch {
      // ignore offline
    }
    logAdminAction({
      category: "product",
      action: `PRODUCT_${status.toUpperCase()}`,
      targetId: productId,
      details: `Product listing status updated to '${status}'.`,
      reason,
    });
  };

  const moderateReview: AdminContextType["moderateReview"] = async (reviewId, status, reason) => {
    moderateProductReview(reviewId, status);
    try {
      await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ status, reason }),
      });
    } catch {
      // ignore offline
    }
    logAdminAction({
      category: "review",
      action: status === "published" ? "REVIEW_APPROVED" : "REVIEW_HIDDEN",
      targetId: reviewId,
      details: `Review #${reviewId} marked '${status}'.`,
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
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("frashioncart.return-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    try {
      await fetch(`/api/admin/returns/${encodeURIComponent(returnId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          status: "approved",
          notes: instructions || "Return approved. Waybill generated for courier collection.",
        }),
      });
    } catch {
      // ignore offline
    }
    void updateRemoteReturnStatus(
      returnId,
      "approved",
      instructions || "Return approved. Waybill generated for courier collection.",
    );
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
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("frashioncart.return-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    try {
      await fetch(`/api/admin/returns/${encodeURIComponent(returnId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ status: "rejected", notes: reason }),
      });
    } catch {
      // ignore offline
    }
    void updateRemoteReturnStatus(returnId, "rejected", reason);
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
    const targetReturn = returnRequests.find((r) => r.id === returnId);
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
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("frashioncart.return-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    void updateRemoteReturnStatus(
      returnId,
      "refunded",
      notes || "Payment provider refund settled to customer card/bank account.",
    );
    if (targetReturn?.orderId) {
      try {
        await fetch("/api/admin/refunds", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({
            orderId: targetReturn.orderId,
            itemId: targetReturn.itemId,
            returnId,
            reason: notes || `Return #${returnId} refunded (${targetReturn.productName})`,
            restock: true,
          }),
        });
      } catch {
        // ignore offline
      }
      await reconcileRefund(
        targetReturn.orderId,
        targetReturn.itemId,
        notes || `Return #${returnId} refunded (${targetReturn.productName})`,
      );
    }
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
    let payout: SellerPayout = {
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
    try {
      const resp = await fetch("/api/admin/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify(params),
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { payout?: SellerPayout };
        if (data.payout?.id) payout = data.payout;
      }
    } catch {
      // ignore offline
    }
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
        window.dispatchEvent(new Event("frashioncart.tickets-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    try {
      await fetch(`/api/admin/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ status }),
      });
    } catch {
      // ignore offline
    }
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
        window.dispatchEvent(new Event("frashioncart.tickets-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    try {
      await fetch(`/api/admin/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ assignedTo: staffName }),
      });
    } catch {
      // ignore offline
    }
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
        window.dispatchEvent(new Event("frashioncart.tickets-updated"));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    try {
      await fetch(`/api/admin/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ replyText: text, isInternal }),
      });
    } catch {
      // ignore offline
    }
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
    let category: MarketplaceCategory = {
      ...cat,
      id: `cat-${Date.now().toString(36)}`,
    };
    try {
      const resp = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify(cat),
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { category?: MarketplaceCategory };
        if (data.category) category = data.category;
      }
    } catch {
      // ignore offline
    }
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
    try {
      await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
      });
    } catch {
      // ignore offline
    }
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
    try {
      await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify(patch),
      });
    } catch {
      // ignore offline
    }
    logAdminAction({
      category: "settings",
      action: "MARKETPLACE_CONFIG_UPDATED",
      details: `Updated platform configuration: ${Object.keys(patch).join(", ")}.`,
    });
  };

  const addStaffMember = async (staff: Omit<StaffMember, "id" | "createdAt" | "lastActive">) => {
    let member: StaffMember = {
      ...staff,
      id: `staff-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };
    try {
      const resp = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify(staff),
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { staffMember?: StaffMember };
        if (data.staffMember) member = data.staffMember;
      }
    } catch {
      // ignore offline
    }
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
    const current = staffMembers.find((s) => s.id === id);
    if (current) {
      try {
        await fetch("/api/admin/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({ ...current, ...patch, id }),
        });
      } catch {
        // ignore offline
      }
    }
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
        sellerApplications,
        loadSellerApplications,
        productModeration,
        logAdminAction,
        approveSeller,
        rejectSeller,
        requestSellerChanges,
        suspendSeller,
        reactivateSeller,
        suspendCustomer,
        reactivateCustomer,
        setProductModeration,
        moderateReview,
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
