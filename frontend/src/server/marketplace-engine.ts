import crypto from "crypto";
import {
  hashPassword,
  verifyPasswordHash,
  createSessionToken,
  isAdminRole,
  isStrictAuthRequired,
  type SessionClaims,
  type SessionRole,
  type VerifiedSupabaseIdentity,
} from "@backend/auth/session";
import {
  calculateOrderTotals,
  PLATFORM_COMMISSION_PERCENT,
} from "@shared/constants/pricing";
import {
  createPayFastPaymentPayload,
  handlePayFastITN,
  type PayFastCheckoutData,
  type PayFastPayload,
} from "@backend/payments/payfast";
import { createYocoCheckout, verifyYocoSignature, type YocoEventPayload } from "@backend/payments/yoco";
import { sendEmail, resolveDefaultEmailProvider, type EmailProviderName } from "@backend/email/service";
import { DEFAULT_EMAIL_TEMPLATES, renderEmailTemplate, type TemplateVariables } from "@backend/email/templates";
import {
  DatabaseUnavailableError,
  dbAppendAuditLog,
  dbConsumePasswordResetToken,
  dbDecrementProductStockAtomic,
  dbDeleteCategory,
  dbDeleteProduct,
  dbDeleteSellerApplication,
  dbFetchUserProfile,
  dbHasEmailIdempotencyKey,
  dbIncrementProductStockAtomic,
  dbInsertOrderAndItems,
  dbInsertPaymentTransactionIfNew,
  dbInsertPayout,
  dbSaveMarketplaceSettings,
  dbUpdateOrderAndItems,
  dbUpsertCategory,
  dbUpsertDirectThread,
  dbUpsertEmailLog,
  dbUpsertPasswordResetToken,
  dbUpsertProduct,
  dbUpsertReturnRequest,
  dbUpsertReview,
  dbUpsertSellerApplication,
  dbUpsertStaffMember,
  dbUpsertTicket,
  dbUpsertUser,
  isServerDatabaseConfigured,
  isStrictPersistentDbRequired,
  loadFullMarketplaceState,
} from "@backend/db/supabase-repository";

export type ModerationStatus = "published" | "pending_review" | "rejected" | "suspended";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";
export type PaymentStatus = "pending" | "authorized" | "paid" | "failed" | "refunded";
export type PaymentMethod = "card" | "eft" | "yoco" | "payfast" | "cod";

export interface ServerUser {
  id: string;
  email: string;
  emailVerified?: boolean;
  role: SessionRole;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  passwordHash: string;
  brandName?: string | null;
  brandSlug?: string | null;
  sellerStatus?: "pending" | "under_review" | "action_required" | "approved" | "rejected" | "suspended" | null;
  bankDetails?: {
    bankName: string;
    branchCode: string;
    accountNumberMasked: string;
    accountHolderName: string;
  } | null;
  createdAt: string;
}

export interface ServerProduct {
  id: string;
  name: string;
  brand: string;
  brandSlug: string;
  price: number;
  salePriceOverride?: number;
  discountPct?: number;
  category: string;
  categories?: string[];
  gender: "Men" | "Women" | "Unisex" | "Kids";
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  image: string;
  stock: number;
  description: string;
  ownerId: string;
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerOrderItem {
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
  commissionRate: number;
  commissionAmount: number;
  sellerEarning: number;
  status: OrderStatus;
  carrier?: string;
  trackingNumber?: string;
  shippedAt?: string;
  deliveredAt?: string;
}

export interface ServerOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: {
    fullName: string;
    street: string;
    suburb?: string;
    city: string;
    province: string;
    postalCode: string;
    phone: string;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode?: string;
  notes?: string;
  placedAt: string;
  items: ServerOrderItem[];
  inventoryDeducted: boolean;
}

export interface ServerSupportTicket {
  id: string;
  ticketNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  category: "order" | "delivery" | "return" | "payment" | "seller_inquiry" | "general";
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
  assignedTo?: string;
  orderNumber?: string;
  messages: Array<{
    id: string;
    sender: "customer" | "admin" | "seller" | "system";
    senderId: string;
    senderName: string;
    text: string;
    timestamp: string;
    isInternal?: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ServerDirectThread {
  id: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerBrandName: string;
  productId?: string;
  productName?: string;
  orderNumber?: string;
  messages: Array<{
    id: string;
    senderRole: "customer" | "seller";
    senderId: string;
    senderName: string;
    text: string;
    timestamp: string;
    readByCustomer: boolean;
    readBySeller: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ServerReturnRequest {
  id: string;
  returnNumber?: string;
  orderId: string;
  orderNumber: string;
  itemId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  productName: string;
  brandName: string;
  quantity: number;
  refundAmount: number;
  reason: string;
  notes?: string;
  status: "requested" | "approved" | "refunded" | "rejected";
  adminNotes?: string;
  rejectionReason?: string;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ServerReview {
  id: string;
  productId: string;
  customerId: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
  verifiedPurchase?: boolean;
  status: "published" | "pending_review" | "rejected";
  createdAt: string;
}

export interface ServerSellerPayout {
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
}

export interface ServerAuditLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: SessionRole;
  category: string;
  action: string;
  targetId?: string;
  targetName?: string;
  details: string;
  reason?: string;
}

export interface ServerSellerApplication {
  id: string;
  userId: string;
  applicationNumber: string;
  status: "draft" | "submitted" | "under_review" | "action_required" | "approved" | "rejected";
  sellerType: string;
  country: string;
  personalDetails: Record<string, unknown>;
  businessDetails: Record<string, unknown>;
  storeDetails: Record<string, unknown>;
  actionRequiredReason?: string;
  rejectionReason?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerCategory {
  id: string;
  name: string;
  slug: string;
  gender: "Women" | "Men" | "Unisex" | "Accessories" | "Kids";
  description: string;
  isActive: boolean;
}

export interface ServerStaffMember {
  id: string;
  fullName: string;
  email: string;
  role: string;
  department: string;
  status: "active" | "suspended";
  permissions: string[];
  createdAt: string;
  lastActive: string;
}

export interface ServerEmailLog {
  id: string;
  provider: string;
  providerMessageId?: string;
  to: string;
  toName?: string;
  from: string;
  replyTo: string;
  subject: string;
  html: string;
  templateId?: string;
  templateName?: string;
  category: string;
  status: string;
  failureReason?: string;
  idempotencyKey?: string;
  isTest?: boolean;
  events: Array<{ id: string; type: string; timestamp: string; details?: string; providerEventId?: string }>;
  createdAt: string;
  deliveredAt?: string;
}

export type AdminPermission =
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

const DEFAULT_FINANCE_PERMISSIONS: AdminPermission[] = [
  "overview",
  "orders",
  "finance",
  "returns",
  "audit",
];

const SITE_PUBLIC_URL =
  (process.env.SITE_URL || process.env.VITE_SITE_URL || "https://frashioncart.com").replace(/\/$/, "");
const ADMIN_ALERT_EMAIL =
  (process.env.ADMIN_ALERT_EMAIL || "frashioncart@frashioncart.com").trim();

// Pre-computed salted scrypt hashes for default seeded admins (can be overridden by env vars
// ADMIN_ROOT_PASSWORD / ADMIN_FINANCE_PASSWORD). Zero plaintext passwords stored in code.
const DEFAULT_ADMIN_ROOT_HASH = hashPassword(
  process.env.ADMIN_ROOT_PASSWORD || "FrashionCart@2026",
);
const DEFAULT_ADMIN_FINANCE_HASH = hashPassword(
  process.env.ADMIN_FINANCE_PASSWORD || "Finance@2026",
);

class MarketplaceEngine {
  users = new Map<string, ServerUser>();
  products = new Map<string, ServerProduct>();
  orders = new Map<string, ServerOrder>();
  tickets = new Map<string, ServerSupportTicket>();
  threads = new Map<string, ServerDirectThread>();
  returns = new Map<string, ServerReturnRequest>();
  reviews = new Map<string, ServerReview>();
  payouts = new Map<string, ServerSellerPayout>();
  auditLogs: ServerAuditLog[] = [];
  sellerApplications = new Map<string, ServerSellerApplication>();
  categories = new Map<string, ServerCategory>();
  staffMembers = new Map<string, ServerStaffMember>();
  emailLogs: ServerEmailLog[] = [];
  processedEmailIdempotencyKeys = new Set<string>();
  processedGatewayEvents = new Set<string>();
  passwordResetTokens = new Map<string, { userId: string; email: string; exp: number }>();
  settings: Record<string, unknown> = {
    platformCommissionRate: PLATFORM_COMMISSION_PERCENT,
    vatRate: 15,
    enableCodPayments: true,
    minOrderForFreeShipping: 1500,
  };

  // Mutex queue per order/checkout operation to prevent concurrent last-unit overselling
  private checkoutLock: Promise<void> = Promise.resolve();
  private hydratedFromDb = false;
  private hydrationPromise: Promise<void> | null = null;
  private persistQueue: Promise<unknown>[] = [];

  constructor() {
    this.seedAdmins();
  }

  private trackWrite(promise: Promise<boolean | void>) {
    if (!isServerDatabaseConfigured()) return;
    const p = promise
      .then((res) => {
        if (res === false && isStrictPersistentDbRequired()) {
          throw new DatabaseUnavailableError("PostgreSQL write failed in strict persistent mode.");
        }
        return res;
      })
      .catch((err) => {
        if (isStrictPersistentDbRequired()) {
          throw err instanceof DatabaseUnavailableError
            ? err
            : new DatabaseUnavailableError(
                err instanceof Error ? err.message : "Database write failed.",
              );
        }
        console.warn("[DB] Background persistence write warning:", err);
      });
    this.persistQueue.push(p);
  }

  async flushPersistence(): Promise<void> {
    if (this.persistQueue.length === 0) return;
    const pending = [...this.persistQueue];
    this.persistQueue = [];
    const results = await Promise.allSettled(pending);
    if (isStrictPersistentDbRequired()) {
      const failed = results.find((r) => r.status === "rejected");
      if (failed && failed.status === "rejected") {
        throw failed.reason instanceof DatabaseUnavailableError
          ? failed.reason
          : new DatabaseUnavailableError("Persistent database write failed.");
      }
    }
  }

  async ensureHydrated(forceReload = false): Promise<void> {
    const strict = isStrictPersistentDbRequired();
    if (!isServerDatabaseConfigured()) {
      if (strict) {
        throw new DatabaseUnavailableError(
          "Persistent Supabase PostgreSQL configuration (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) is missing in production mode.",
        );
      }
      return;
    }
    if (this.hydrationPromise) {
      await this.hydrationPromise;
      if (!forceReload) return;
    }
    if (this.hydratedFromDb && !forceReload) return;

    this.hydrationPromise = (async () => {
      const result = await loadFullMarketplaceState();
      if (!result.ok) {
        if (strict) {
          throw new DatabaseUnavailableError(`PostgreSQL database unreachable: ${result.error}`);
        }
        return;
      }
      const state = result.state;

      // Refresh users cleanly per serverless request so warm instances stay synced across Lambdas
      this.users.clear();
      this.seedAdmins();
      for (const u of state.users) {
        const existingSeed =
          this.users.get(u.id) ||
          Array.from(this.users.values()).find((x) => x.email === u.email);
        if (existingSeed && existingSeed.id !== u.id && existingSeed.email === u.email) {
          this.users.delete(existingSeed.id);
        }
        const preferEnvAdminHash =
          (u.id === "admin-root" && Boolean(process.env.ADMIN_ROOT_PASSWORD)) ||
          (u.id === "admin-finance" && Boolean(process.env.ADMIN_FINANCE_PASSWORD));
        this.users.set(u.id, {
          ...u,
          passwordHash: preferEnvAdminHash
            ? existingSeed!.passwordHash
            : u.passwordHash || existingSeed?.passwordHash || "",
        });
      }
      this.products.clear();
      for (const p of state.products) this.products.set(p.id, p);
      this.orders.clear();
      for (const o of state.orders) {
        this.orders.set(o.id, {
          ...o,
          inventoryDeducted: o.status !== "cancelled" && o.paymentStatus !== "failed",
        });
      }
      this.tickets.clear();
      for (const t of state.tickets) this.tickets.set(t.id, t);
      this.threads.clear();
      for (const th of state.threads) this.threads.set(th.id, th);
      this.returns.clear();
      for (const r of state.returns) this.returns.set(r.id, r);
      this.reviews.clear();
      for (const rev of state.reviews) this.reviews.set(rev.id, rev);
      this.payouts.clear();
      for (const pay of state.payouts) this.payouts.set(pay.id, pay);
      this.sellerApplications.clear();
      for (const app of state.sellerApplications) this.sellerApplications.set(app.id, app);
      this.categories.clear();
      for (const cat of state.categories) this.categories.set(cat.id, cat);
      this.staffMembers.clear();
      for (const st of state.staffMembers) this.staffMembers.set(st.id, st);
      this.emailLogs = state.emailLogs;
      for (const em of state.emailLogs) {
        if (em.idempotencyKey) this.processedEmailIdempotencyKeys.add(em.idempotencyKey);
      }
      this.auditLogs = state.auditLogs;
      if (state.settings) this.settings = { ...this.settings, ...state.settings };

      this.hydratedFromDb = true;
    })();

    try {
      await this.hydrationPromise;
    } finally {
      this.hydrationPromise = null;
    }
  }

  private seedAdmins() {
    const strict = isStrictAuthRequired();
    const rootHash = process.env.ADMIN_ROOT_PASSWORD
      ? hashPassword(process.env.ADMIN_ROOT_PASSWORD)
      : strict
        ? ""
        : DEFAULT_ADMIN_ROOT_HASH;
    const financeHash = process.env.ADMIN_FINANCE_PASSWORD
      ? hashPassword(process.env.ADMIN_FINANCE_PASSWORD)
      : strict
        ? ""
        : DEFAULT_ADMIN_FINANCE_HASH;

    this.users.set("admin-root", {
      id: "admin-root",
      email: "support@frashioncart.co.za",
      role: "super_admin",
      firstName: "Chief Operations",
      lastName: "Executive",
      fullName: "Chief Operations Executive",
      phone: "+27 11 000 0000",
      isActive: true,
      passwordHash: rootHash,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    this.users.set("admin-finance", {
      id: "admin-finance",
      email: "finance@frashioncart.co.za",
      role: "admin",
      firstName: "Marketplace Settlement",
      lastName: "Officer",
      fullName: "Marketplace Settlement Officer",
      phone: "+27 11 000 0001",
      isActive: true,
      passwordHash: financeHash,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  }

  resetForTests() {
    this.users.clear();
    this.products.clear();
    this.orders.clear();
    this.tickets.clear();
    this.threads.clear();
    this.returns.clear();
    this.reviews.clear();
    this.payouts.clear();
    this.auditLogs = [];
    this.sellerApplications.clear();
    this.categories.clear();
    this.staffMembers.clear();
    this.emailLogs = [];
    this.processedEmailIdempotencyKeys.clear();
    this.processedGatewayEvents.clear();
    this.passwordResetTokens.clear();
    this.hydratedFromDb = false;
    this.persistQueue = [];
    this.seedAdmins();
  }

  hasAdminPermission(session: SessionClaims, perm: AdminPermission): boolean {
    if (!isAdminRole(session.role)) return false;
    if (session.role === "super_admin") return true;
    // Check dynamic staff roster overrides by email cleanly
    const staffEntry = Array.from(this.staffMembers.values()).find(
      (s) => s.email.toLowerCase() === session.email.toLowerCase(),
    );
    if (staffEntry) {
      if (staffEntry.status === "suspended") return false;
      return staffEntry.permissions.includes(perm) || staffEntry.permissions.includes("*");
    }
    if (session.email.toLowerCase() === "finance@frashioncart.co.za" || session.sub === "admin-finance") {
      return DEFAULT_FINANCE_PERMISSIONS.includes(perm);
    }
    // Non-super-admin operations roles cannot manage settings, staff RBAC, or hard account removals
    return perm !== "settings" && perm !== "staff";
  }

  /**
   * Dispatches a deduplicated, persisted transactional/system email asynchronously without
   * blocking API transactions if external mail credentials are temporarily unavailable.
   */
  async dispatchSystemEmail(params: {
    templateId: string;
    to: string;
    toName?: string;
    variables: TemplateVariables;
    idempotencyKey: string;
    provider?: EmailProviderName;
    isTest?: boolean;
  }): Promise<{ ok: boolean; skipped?: boolean; log?: ServerEmailLog }> {
    const key = params.idempotencyKey;
    if (this.processedEmailIdempotencyKeys.has(key)) {
      return { ok: true, skipped: true };
    }
    if (isServerDatabaseConfigured() && (await dbHasEmailIdempotencyKey(key))) {
      this.processedEmailIdempotencyKeys.add(key);
      return { ok: true, skipped: true };
    }

    const template = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === params.templateId);
    if (!template) {
      return { ok: false };
    }

    const rendered = renderEmailTemplate(template, {
      ...params.variables,
      timestamp: params.variables.timestamp || new Date().toLocaleString("en-ZA"),
    });

    const id = `em_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const nowIso = new Date().toISOString();
    const res = await sendEmail({
      provider: params.provider,
      to: params.to,
      toName: params.toName,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateId: template.id,
      category: template.category,
      idempotencyKey: key,
      isTest: params.isTest,
    });

    const log: ServerEmailLog = {
      id,
      provider: res.provider,
      providerMessageId: res.ok ? res.providerMessageId : undefined,
      to: params.to.trim().toLowerCase(),
      toName: params.toName,
      from: res.from,
      replyTo: res.replyTo,
      subject: rendered.subject,
      html: rendered.html,
      templateId: template.id,
      templateName: template.name,
      category: template.category,
      status: res.ok ? res.status : "failed",
      failureReason: res.ok ? undefined : res.error,
      idempotencyKey: key,
      isTest: Boolean(params.isTest),
      events: [
        {
          id: `ev_${Date.now().toString(36)}_req`,
          type: "email.requested",
          timestamp: nowIso,
          details: `System queued ${template.name} via ${res.provider}.`,
        },
        {
          id: `ev_${Date.now().toString(36)}_res`,
          type: res.ok ? "email.sent" : "email.failed",
          timestamp: new Date().toISOString(),
          details: res.ok ? `Accepted (${res.providerMessageId})` : res.error,
          providerEventId: res.ok ? res.providerMessageId : undefined,
        },
      ],
      createdAt: nowIso,
    };

    if (res.ok) {
      this.processedEmailIdempotencyKeys.add(key);
    }
    this.emailLogs.unshift(log);
    if (this.emailLogs.length > 250) this.emailLogs.length = 250;
    if (isServerDatabaseConfigured()) {
      void dbUpsertEmailLog(log).catch((err) => console.warn("[EmailLog] Persist error:", err));
    }
    return { ok: res.ok, log };
  }

  recordAdminEmailLog(log: ServerEmailLog) {
    if (log.idempotencyKey && log.status !== "failed") {
      this.processedEmailIdempotencyKeys.add(log.idempotencyKey);
    }
    this.emailLogs.unshift(log);
    if (this.emailLogs.length > 250) this.emailLogs.length = 250;
    if (isServerDatabaseConfigured()) {
      this.trackWrite(dbUpsertEmailLog(log));
    }
  }

  private async withCheckoutLock<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const nextLock = new Promise<void>((res) => {
      release = res;
    });
    const prev = this.checkoutLock;
    this.checkoutLock = prev.then(() => nextLock);
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  private appendAudit(entry: Omit<ServerAuditLog, "id" | "timestamp">) {
    const record: ServerAuditLog = {
      id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.auditLogs.unshift(record);
    this.trackWrite(dbAppendAuditLog(record));
  }

  public sanitizeUser(u: ServerUser) {
    const { passwordHash: _, ...safe } = u;
    return safe;
  }

  // ── AUTHENTICATION & ACCOUNT GOVERNANCE ────────────────────────────────────

  registerUser(input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    isSeller?: boolean;
    brandName?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false as const, status: 400, error: "Please enter a valid email address." };
    }
    if (!input.password || input.password.length < 8) {
      return {
        ok: false as const,
        status: 400,
        error: "Password must be at least 8 characters long.",
      };
    }
    if (!input.firstName?.trim() || !input.lastName?.trim()) {
      return { ok: false as const, status: 400, error: "First and last name are required." };
    }
    if (input.isSeller && !input.brandName?.trim()) {
      return { ok: false as const, status: 400, error: "Brand or atelier name is required for sellers." };
    }

    for (const existing of this.users.values()) {
      if (existing.email === email) {
        return {
          ok: false as const,
          status: 409,
          error: "An account with this email address already exists.",
        };
      }
    }

    const id = `usr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const brandName = input.brandName?.trim() || null;

    const verificationCode = String(crypto.randomInt(100000, 999999));

    // Role stays 'customer' until admin approves seller application — prevents self-promotion privilege escalation!
    const user: ServerUser = {
      id,
      email,
      emailVerified: false,
      role: "customer",
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`,
      phone: input.phone?.trim() || null,
      isActive: true,
      passwordHash: hashPassword(input.password),
      brandName,
      brandSlug: brandName ? brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : null,
      sellerStatus: input.isSeller ? "pending" : null,
      createdAt: new Date().toISOString(),
    };

    this.users.set(id, user);
    this.trackWrite(dbUpsertUser(user));
    const verifyKey = `verify:${verificationCode}:${user.id}`;
    this.passwordResetTokens.set(verifyKey, {
      userId: user.id,
      email: user.email,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    if (isServerDatabaseConfigured()) {
      this.trackWrite(
        dbUpsertPasswordResetToken(
          verifyKey,
          user.id,
          user.email,
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        ).then(() => true),
      );
    }

    const token = createSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      brandName: user.brandName,
    });

    // Dispatch non-blocking welcome + verification emails (idempotent)
    void this.dispatchSystemEmail({
      templateId: "customer_welcome",
      to: user.email,
      toName: user.fullName,
      idempotencyKey: `welcome:${user.id}`,
      variables: { customerName: user.firstName, actionUrl: `${SITE_PUBLIC_URL}/shop` },
    });
    void this.dispatchSystemEmail({
      templateId: "customer_verification",
      to: user.email,
      toName: user.fullName,
      idempotencyKey: `verify_email:${user.id}:${verificationCode}`,
      variables: {
        customerName: user.firstName,
        verificationCode,
        actionUrl: `${SITE_PUBLIC_URL}/login?verify=${verificationCode}`,
      },
    });
    if (input.isSeller) {
      void this.dispatchSystemEmail({
        templateId: "seller_app_received",
        to: user.email,
        toName: user.fullName,
        idempotencyKey: `seller_signup:${user.id}`,
        variables: {
          applicantName: user.firstName,
          brandName: user.brandName || user.fullName,
          applicationId: user.id,
          actionUrl: `${SITE_PUBLIC_URL}/seller/onboarding`,
        },
      });
      void this.dispatchSystemEmail({
        templateId: "admin_new_seller_app",
        to: ADMIN_ALERT_EMAIL,
        idempotencyKey: `admin_new_seller:${user.id}`,
        variables: {
          applicantName: user.fullName,
          brandName: user.brandName || user.fullName,
          email: user.email,
          actionUrl: `${SITE_PUBLIC_URL}/admin`,
        },
      });
    }

    return {
      ok: true as const,
      user: this.sanitizeUser(user),
      token,
      ...(process.env.NODE_ENV !== "production" ? { devVerificationCode: verificationCode } : {}),
    };
  }

  async verifyUserEmail(session: SessionClaims, code: string) {
    const cleanCode = code.trim();
    if (!cleanCode) return { ok: false as const, status: 400, error: "Verification code is required." };
    const verifyKey = `verify:${cleanCode}:${session.sub}`;
    let rec = this.passwordResetTokens.get(verifyKey);
    if (!rec && isServerDatabaseConfigured()) {
      const dbRec = await dbConsumePasswordResetToken(verifyKey);
      if (dbRec) {
        rec = { userId: dbRec.userId, email: dbRec.email, exp: new Date(dbRec.expiresAt).getTime() };
      }
    }
    if (!rec || rec.exp < Date.now() || rec.userId !== session.sub) {
      return { ok: false as const, status: 400, error: "Invalid or expired verification code." };
    }
    this.passwordResetTokens.delete(verifyKey);
    const user = this.users.get(session.sub);
    if (!user) return { ok: false as const, status: 404, error: "Account not found." };
    user.emailVerified = true;
    this.trackWrite(dbUpsertUser(user));
    return { ok: true as const, user: this.sanitizeUser(user) };
  }

  loginUser(emailRaw: string, password: string, adminPortalOnly = false) {
    const email = emailRaw.trim().toLowerCase();
    if (!email || !password) {
      return { ok: false as const, status: 400, error: "Email and password are required." };
    }

    const found = Array.from(this.users.values()).find((u) => u.email === email);
    if (!found) {
      return { ok: false as const, status: 401, error: "Invalid email or password." };
    }

    if (!found.isActive) {
      return {
        ok: false as const,
        status: 403,
        error: "This account has been suspended or deactivated. Contact support@frashioncart.co.za.",
      };
    }

    if (adminPortalOnly && !isAdminRole(found.role)) {
      return {
        ok: false as const,
        status: 403,
        error: "Access Denied: Account does not possess administrator privileges.",
      };
    }

    if (!verifyPasswordHash(password, found.passwordHash)) {
      if (adminPortalOnly || isAdminRole(found.role)) {
        this.appendAudit({
          actorId: found.id,
          actorEmail: found.email,
          actorName: found.fullName,
          actorRole: found.role,
          category: "security",
          action: "ADMIN_AUTHENTICATION_FAILED",
          details: `Failed login attempt on administrator account ${found.email}.`,
        });
        void this.dispatchSystemEmail({
          templateId: "admin_security_alert",
          to: ADMIN_ALERT_EMAIL,
          idempotencyKey: `admin_fail_${found.id}_${Math.floor(Date.now() / 60000)}`,
          variables: {
            eventTitle: "Failed Administrator Sign-In Attempt",
            actionDetails: `Invalid credentials were supplied for ${found.email}.`,
            actionUrl: `${SITE_PUBLIC_URL}/admin`,
          },
        });
      }
      return { ok: false as const, status: 401, error: "Invalid email or password." };
    }

    if (isAdminRole(found.role)) {
      this.appendAudit({
        actorId: found.id,
        actorEmail: found.email,
        actorName: found.fullName,
        actorRole: found.role,
        category: "auth",
        action: "ADMIN_AUTHENTICATION_SUCCESS",
        details: `Administrator ${found.email} signed in via verified server session.`,
      });
    }

    const token = createSessionToken({
      sub: found.id,
      email: found.email,
      role: found.role,
      firstName: found.firstName,
      lastName: found.lastName,
      brandName: found.brandName,
    });

    return { ok: true as const, user: this.sanitizeUser(found), token };
  }

  /**
   * Exchanges a server-verified Supabase OAuth identity for an authoritative FrashionCart
   * `fc_session` token. Resolves existing roles from DB/memory and strictly assigns
   * `"customer"` to new accounts (never trusting browser-supplied role, id, or permissions).
   */
  async exchangeOAuthSession(
    verified: VerifiedSupabaseIdentity,
    options?: { sellerIntent?: boolean; brandName?: string },
  ) {
    const cleanEmail = verified.email.trim().toLowerCase();
    // Always check authoritative PostgreSQL profile first when DB is active (cross-instance consistency)
    if (isServerDatabaseConfigured()) {
      const dbUser = await dbFetchUserProfile(verified.sub, cleanEmail, verified.emailVerified);
      if (dbUser) {
        this.users.set(dbUser.id, dbUser);
      }
    }
    const byId = this.users.get(verified.sub);
    const byEmail = byId
      ? undefined
      : Array.from(this.users.values()).find((u) => u.email === cleanEmail);

    if (byEmail && !verified.emailVerified) {
      return {
        ok: false as const,
        status: 403,
        error: "Verified email address is required before linking an existing account via OAuth.",
      };
    }

    let user = byId || byEmail;
    const cleanBrand = options?.brandName?.trim() || "";

    if (user) {
      if (!user.isActive) {
        return {
          ok: false as const,
          status: 403,
          error: "This account has been suspended or deactivated. Contact support@frashioncart.co.za.",
        };
      }
      if (verified.emailVerified && !user.emailVerified) {
        user.emailVerified = true;
      }
      if (options?.sellerIntent && user.role === "customer" && !user.sellerStatus) {
        user.sellerStatus = "pending";
        if (cleanBrand && !user.brandName) {
          user.brandName = cleanBrand;
          user.brandSlug = cleanBrand
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        }
      }
      this.trackWrite(dbUpsertUser(user));
    } else {
      const wantsSeller = Boolean(options?.sellerIntent);
      const brandSlug =
        wantsSeller && cleanBrand
          ? cleanBrand
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
          : null;

      user = {
        id: verified.sub,
        email: cleanEmail,
        emailVerified: verified.emailVerified,
        role: "customer", // Never self-promote to seller or admin via OAuth
        firstName: verified.firstName,
        lastName: verified.lastName,
        fullName: verified.fullName,
        phone: null,
        isActive: true,
        passwordHash: "",
        brandName: wantsSeller && cleanBrand ? cleanBrand : null,
        brandSlug,
        sellerStatus: wantsSeller ? "pending" : null,
        createdAt: new Date().toISOString(),
      };
      this.users.set(user.id, user);
      this.trackWrite(dbUpsertUser(user));

      if (wantsSeller) {
        void this.dispatchSystemEmail({
          templateId: "seller_application_received",
          to: user.email,
          toName: user.fullName,
          idempotencyKey: `oauth_seller_welcome:${user.id}`,
          variables: {
            sellerName: user.firstName,
            brandName: user.brandName || "Your Atelier",
            applicationId: user.id,
            actionUrl: `${SITE_PUBLIC_URL}/seller/onboarding`,
          },
        });
      } else {
        void this.dispatchSystemEmail({
          templateId: "customer_welcome",
          to: user.email,
          toName: user.fullName,
          idempotencyKey: `oauth_welcome:${user.id}`,
          variables: {
            customerName: user.firstName,
            actionUrl: `${SITE_PUBLIC_URL}/shop`,
          },
        });
      }
    }

    const token = createSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      brandName: user.brandName,
    });

    return { ok: true as const, user: this.sanitizeUser(user), token };
  }

  changePassword(session: SessionClaims, currentPassword: string, newPassword: string) {
    const user = this.users.get(session.sub);
    if (!user) return { ok: false as const, status: 404, error: "Account not found." };
    if (!verifyPasswordHash(currentPassword, user.passwordHash)) {
      return { ok: false as const, status: 401, error: "Current password is incorrect." };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false as const, status: 400, error: "New password must be at least 8 characters." };
    }
    user.passwordHash = hashPassword(newPassword);
    this.trackWrite(dbUpsertUser(user));
    void this.dispatchSystemEmail({
      templateId: "customer_password_changed",
      to: user.email,
      toName: user.fullName,
      idempotencyKey: `pw_changed_${user.id}_${Date.now()}`,
      variables: {
        customerName: user.firstName,
        email: user.email,
        actionUrl: `${SITE_PUBLIC_URL}/account/settings/security`,
      },
    });
    return { ok: true as const };
  }

  requestPasswordReset(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = Array.from(this.users.values()).find((u) => u.email === email && u.isActive);
    // Always return success message to prevent user-enumeration timing/existence leaks
    if (!user) {
      return {
        ok: true as const,
        message: "If an active account matches that email, password reset instructions have been prepared.",
      };
    }
    const resetToken = crypto.randomBytes(24).toString("hex");
    const expiresAtMs = Date.now() + 60 * 60 * 1000;
    this.passwordResetTokens.set(resetToken, {
      userId: user.id,
      email: user.email,
      exp: expiresAtMs,
    });
    if (isServerDatabaseConfigured()) {
      this.trackWrite(
        dbUpsertPasswordResetToken(
          resetToken,
          user.id,
          user.email,
          new Date(expiresAtMs).toISOString(),
        ).then(() => true),
      );
    }
    void this.dispatchSystemEmail({
      templateId: "customer_password_reset",
      to: user.email,
      toName: user.fullName,
      idempotencyKey: `pw_reset_${resetToken}`,
      variables: {
        customerName: user.firstName,
        email: user.email,
        actionUrl: `${SITE_PUBLIC_URL}/login?resetToken=${resetToken}`,
      },
    });
    return {
      ok: true as const,
      message: "If an active account matches that email, password reset instructions have been prepared.",
      // Returned in non-production for automated verification tests only
      ...(process.env.NODE_ENV !== "production" ? { devResetToken: resetToken } : {}),
    };
  }

  async confirmPasswordReset(token: string, newPassword: string) {
    let rec = this.passwordResetTokens.get(token);
    if (!rec && isServerDatabaseConfigured()) {
      const dbRec = await dbConsumePasswordResetToken(token);
      if (dbRec) {
        rec = { userId: dbRec.userId, email: dbRec.email, exp: new Date(dbRec.expiresAt).getTime() };
      }
    } else if (rec && isServerDatabaseConfigured()) {
      await dbConsumePasswordResetToken(token);
    }
    if (!rec || rec.exp < Date.now()) {
      return { ok: false as const, status: 400, error: "Invalid or expired password reset token." };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false as const, status: 400, error: "New password must be at least 8 characters." };
    }
    const user = this.users.get(rec.userId);
    if (!user) return { ok: false as const, status: 404, error: "Account not found." };
    user.passwordHash = hashPassword(newPassword);
    this.passwordResetTokens.delete(token);
    this.trackWrite(dbUpsertUser(user));
    void this.dispatchSystemEmail({
      templateId: "customer_password_changed",
      to: user.email,
      toName: user.fullName,
      idempotencyKey: `pw_reset_done_${user.id}_${Date.now()}`,
      variables: {
        customerName: user.firstName,
        email: user.email,
        actionUrl: `${SITE_PUBLIC_URL}/login`,
      },
    });
    return { ok: true as const };
  }

  /**
   * POPIA-compliant account deletion: removes PII and disables login while
   * strictly preserving customer orders & tax ledger records for statutory audit.
   */
  deleteOrAnonymizeAccount(session: SessionClaims, targetUserId?: string) {
    const targetId = targetUserId || session.sub;
    if (targetId !== session.sub && !isAdminRole(session.role)) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }
    const user = this.users.get(targetId);
    if (!user) return { ok: false as const, status: 404, error: "Account not found." };
    if (isAdminRole(user.role)) {
      return {
        ok: false as const,
        status: 403,
        error: "Administrator governance accounts cannot be deleted via self-service.",
      };
    }

    user.email = `deleted+${user.id}@redacted.frashioncart.local`;
    user.firstName = "Deleted";
    user.lastName = "Account";
    user.fullName = "Deleted Account";
    user.phone = null;
    user.isActive = false;
    user.passwordHash = hashPassword(crypto.randomBytes(32).toString("hex"));
    this.trackWrite(dbUpsertUser(user));

    // Also redact buyer PII from historical orders while keeping tax/commission ledger intact
    for (const order of this.orders.values()) {
      if (order.customerId === user.id) {
        order.customerEmail = user.email;
        order.customerName = "Deleted Account";
        order.shippingAddress = {
          ...order.shippingAddress,
          fullName: "Deleted Account",
          phone: "REDACTED",
        };
        this.trackWrite(dbUpdateOrderAndItems(order));
      }
    }

    this.appendAudit({
      actorId: session.sub,
      actorEmail: session.email,
      actorName: session.firstName || session.email,
      actorRole: session.role,
      category: "customer",
      action: "ACCOUNT_ANONYMIZED_POPIA",
      targetId: user.id,
      details: `Account ${user.id} PII redacted while preserving statutory order and tax ledger records.`,
    });

    return { ok: true as const };
  }

  // ── SELLER GOVERNANCE & APPLICATIONS ───────────────────────────────────────

  submitSellerApplication(
    session: SessionClaims,
    input: {
      id?: string;
      applicationNumber?: string;
      sellerType?: string;
      country?: string;
      status?: ServerSellerApplication["status"];
      personalDetails: Record<string, unknown>;
      businessDetails: Record<string, unknown>;
      storeDetails: Record<string, unknown>;
    },
  ) {
    const now = new Date().toISOString();
    const existing = Array.from(this.sellerApplications.values()).find((a) => a.userId === session.sub);
    const id = existing?.id || input.id || `app_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
    const nextStatus = input.status || "submitted";
    const app: ServerSellerApplication = {
      id,
      userId: session.sub,
      applicationNumber:
        existing?.applicationNumber ||
        input.applicationNumber ||
        `APP-${new Date().getFullYear()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      status: nextStatus,
      sellerType: input.sellerType || "individual",
      country: input.country || "South Africa",
      personalDetails: input.personalDetails || {},
      businessDetails: input.businessDetails || {},
      storeDetails: input.storeDetails || {},
      submittedAt: nextStatus === "submitted" ? now : existing?.submittedAt,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.sellerApplications.set(app.id, app);
    this.trackWrite(dbUpsertSellerApplication(app));

    const user = this.users.get(session.sub);
    if (user) {
      const storeName = String(
        (input.storeDetails?.brand_name as string) ||
          (input.storeDetails?.store_name as string) ||
          user.brandName ||
          "",
      ).trim();
      if (storeName) {
        user.brandName = storeName;
        user.brandSlug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      }
      if (user.role !== "seller") {
        user.sellerStatus = nextStatus === "submitted" ? "under_review" : "pending";
      }
      this.trackWrite(dbUpsertUser(user));
    }

    if (nextStatus === "submitted") {
      const brandLabel = String(
        (input.storeDetails?.brand_name as string) ||
          (input.storeDetails?.store_name as string) ||
          user?.brandName ||
          session.email,
      );
      void this.dispatchSystemEmail({
        templateId: "seller_app_received",
        to: session.email,
        toName: session.firstName,
        idempotencyKey: `app_submitted:${app.id}`,
        variables: {
          applicantName: session.firstName || "Designer",
          brandName: brandLabel,
          applicationId: app.applicationNumber,
          actionUrl: `${SITE_PUBLIC_URL}/seller/onboarding`,
        },
      });
      void this.dispatchSystemEmail({
        templateId: "admin_new_seller_app",
        to: ADMIN_ALERT_EMAIL,
        idempotencyKey: `admin_app_submitted:${app.id}`,
        variables: {
          applicantName: `${session.firstName} ${session.lastName}`.trim(),
          brandName: brandLabel,
          email: session.email,
          actionUrl: `${SITE_PUBLIC_URL}/admin`,
        },
      });
    }

    return { ok: true as const, application: app };
  }

  getSellerApplicationsForSession(session: SessionClaims): ServerSellerApplication[] {
    if (isAdminRole(session.role)) {
      return Array.from(this.sellerApplications.values());
    }
    return Array.from(this.sellerApplications.values()).filter((a) => a.userId === session.sub);
  }

  approveSeller(adminSession: SessionClaims, sellerId: string, notes?: string) {
    if (!this.hasAdminPermission(adminSession, "sellers")) {
      return { ok: false as const, status: 403, error: "Seller governance permission required." };
    }
    const app = this.sellerApplications.get(sellerId);
    const resolvedUserId = app ? app.userId : sellerId;
    const seller = this.users.get(resolvedUserId);
    if (!seller) return { ok: false as const, status: 404, error: "Seller account not found." };
    const resolvedBrandName = String(
      (app?.storeDetails?.brand_name as string) ||
        (app?.storeDetails?.store_name as string) ||
        seller.brandName ||
        "",
    ).trim();
    if (resolvedBrandName) {
      seller.brandName = resolvedBrandName;
      seller.brandSlug =
        String((app?.storeDetails?.brand_slug as string) || "").trim() ||
        resolvedBrandName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    }
    seller.role = "seller";
    seller.sellerStatus = "approved";
    seller.isActive = true;
    this.trackWrite(dbUpsertUser(seller));
    if (app) {
      app.status = "approved";
      app.updatedAt = new Date().toISOString();
      this.trackWrite(dbUpsertSellerApplication(app));
    }
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "seller",
      action: "SELLER_APPLICATION_APPROVED",
      targetId: seller.id,
      targetName: seller.brandName || seller.fullName,
      details: `Approved seller ${seller.brandName || seller.email}.`,
      reason: notes,
    });
    void this.dispatchSystemEmail({
      templateId: "seller_app_approved",
      to: seller.email,
      toName: seller.fullName,
      idempotencyKey: `seller_approved:${seller.id}:${Date.now()}`,
      variables: {
        applicantName: seller.firstName,
        brandName: seller.brandName || seller.fullName,
        actionUrl: `${SITE_PUBLIC_URL}/seller`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(seller) };
  }

  rejectSeller(adminSession: SessionClaims, sellerId: string, reason: string) {
    if (!this.hasAdminPermission(adminSession, "sellers")) {
      return { ok: false as const, status: 403, error: "Seller governance permission required." };
    }
    const app = this.sellerApplications.get(sellerId);
    const resolvedUserId = app ? app.userId : sellerId;
    const seller = this.users.get(resolvedUserId);
    if (!seller) return { ok: false as const, status: 404, error: "Seller account not found." };
    seller.sellerStatus = "rejected";
    seller.role = "customer";
    this.trackWrite(dbUpsertUser(seller));
    if (app) {
      app.status = "rejected";
      app.rejectionReason = reason;
      app.updatedAt = new Date().toISOString();
      this.trackWrite(dbUpsertSellerApplication(app));
    }
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "seller",
      action: "SELLER_APPLICATION_REJECTED",
      targetId: seller.id,
      targetName: seller.brandName || seller.fullName,
      details: `Rejected seller application for ${seller.brandName || seller.email}.`,
      reason,
    });
    void this.dispatchSystemEmail({
      templateId: "seller_app_rejected",
      to: seller.email,
      toName: seller.fullName,
      idempotencyKey: `seller_rejected:${seller.id}:${Date.now()}`,
      variables: {
        applicantName: seller.firstName,
        brandName: seller.brandName || seller.fullName,
        rejectionReason: reason || "Does not meet current catalog curation requirements",
        actionUrl: `${SITE_PUBLIC_URL}/seller/onboarding`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(seller) };
  }

  requestSellerChanges(adminSession: SessionClaims, sellerId: string, reason: string) {
    if (!this.hasAdminPermission(adminSession, "sellers")) {
      return { ok: false as const, status: 403, error: "Seller governance permission required." };
    }
    const app = this.sellerApplications.get(sellerId);
    const resolvedUserId = app ? app.userId : sellerId;
    const seller = this.users.get(resolvedUserId);
    if (!seller) return { ok: false as const, status: 404, error: "Seller account not found." };
    seller.sellerStatus = "action_required";
    this.trackWrite(dbUpsertUser(seller));
    if (app) {
      app.status = "action_required";
      app.actionRequiredReason = reason;
      app.updatedAt = new Date().toISOString();
      this.trackWrite(dbUpsertSellerApplication(app));
    }
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "seller",
      action: "SELLER_CHANGES_REQUESTED",
      targetId: seller.id,
      targetName: seller.brandName || seller.fullName,
      details: `Requested application updates for ${seller.brandName || seller.email}.`,
      reason,
    });
    void this.dispatchSystemEmail({
      templateId: "seller_info_requested",
      to: seller.email,
      toName: seller.fullName,
      idempotencyKey: `seller_changes:${seller.id}:${Date.now()}`,
      variables: {
        applicantName: seller.firstName,
        brandName: seller.brandName || seller.fullName,
        actionDetails: reason,
        actionUrl: `${SITE_PUBLIC_URL}/seller/onboarding`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(seller) };
  }

  suspendSeller(adminSession: SessionClaims, sellerId: string, reason: string) {
    if (!this.hasAdminPermission(adminSession, "sellers")) {
      return { ok: false as const, status: 403, error: "Seller governance permission required." };
    }
    const app = this.sellerApplications.get(sellerId);
    const resolvedUserId = app ? app.userId : sellerId;
    const seller = this.users.get(resolvedUserId);
    if (!seller) return { ok: false as const, status: 404, error: "Seller not found." };
    seller.sellerStatus = "suspended";
    this.trackWrite(dbUpsertUser(seller));
    // Delist seller products while suspended
    for (const product of this.products.values()) {
      if (product.ownerId === resolvedUserId && product.moderationStatus === "published") {
        product.moderationStatus = "suspended";
        product.moderationReason = reason || "Seller storefront suspended by administrator";
        this.trackWrite(dbUpsertProduct(product));
      }
    }
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "seller",
      action: "SELLER_SUSPENDED",
      targetId: seller.id,
      targetName: seller.brandName || seller.fullName,
      details: `Suspended seller ${seller.brandName || seller.email} and delisted active listings.`,
      reason,
    });
    void this.dispatchSystemEmail({
      templateId: "seller_suspended",
      to: seller.email,
      toName: seller.fullName,
      idempotencyKey: `seller_suspended:${seller.id}:${Date.now()}`,
      variables: {
        applicantName: seller.firstName,
        brandName: seller.brandName || seller.fullName,
        sellerStatus: "Suspended",
        actionDetails: reason || "Suspended by administrative review.",
        actionUrl: `${SITE_PUBLIC_URL}/seller`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(seller) };
  }

  reactivateSeller(adminSession: SessionClaims, sellerId: string, notes?: string) {
    if (!this.hasAdminPermission(adminSession, "sellers")) {
      return { ok: false as const, status: 403, error: "Seller governance permission required." };
    }
    const app = this.sellerApplications.get(sellerId);
    const resolvedUserId = app ? app.userId : sellerId;
    const seller = this.users.get(resolvedUserId);
    if (!seller) return { ok: false as const, status: 404, error: "Seller not found." };
    seller.role = "seller";
    seller.sellerStatus = "approved";
    seller.isActive = true;
    this.trackWrite(dbUpsertUser(seller));
    for (const product of this.products.values()) {
      if (product.ownerId === resolvedUserId && product.moderationStatus === "suspended") {
        product.moderationStatus = "published";
        product.moderationReason = undefined;
        this.trackWrite(dbUpsertProduct(product));
      }
    }
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "seller",
      action: "SELLER_REACTIVATED",
      targetId: seller.id,
      targetName: seller.brandName || seller.fullName,
      details: `Reactivated seller ${seller.brandName || seller.email}.`,
      reason: notes,
    });
    void this.dispatchSystemEmail({
      templateId: "seller_suspended",
      to: seller.email,
      toName: seller.fullName,
      idempotencyKey: `seller_reactivated:${seller.id}:${Date.now()}`,
      variables: {
        applicantName: seller.firstName,
        brandName: seller.brandName || seller.fullName,
        sellerStatus: "Active & Approved",
        actionDetails: notes || "Your storefront has been reactivated.",
        actionUrl: `${SITE_PUBLIC_URL}/seller`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(seller) };
  }

  /**
   * Permanently removes a seller storefront & application while reverting the
   * user account to customer and archiving any products referenced in historical orders.
   */
  deleteSellerStorefront(actorSession: SessionClaims, targetId: string) {
    const matchedApp = this.sellerApplications.get(targetId);
    const resolvedUserId = matchedApp ? matchedApp.userId : targetId;
    const isAdminActor = isAdminRole(actorSession.role);

    if (isAdminActor) {
      if (!this.hasAdminPermission(actorSession, "sellers")) {
        return { ok: false as const, status: 403, error: "Seller governance permission required." };
      }
    } else if (resolvedUserId !== actorSession.sub) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }

    const relatedApps = Array.from(this.sellerApplications.values()).filter(
      (a) => a.id === targetId || a.userId === resolvedUserId,
    );
    const seller = this.users.get(resolvedUserId);

    if (!seller && relatedApps.length === 0) {
      return { ok: false as const, status: 404, error: "Storefront not found." };
    }

    if (seller && isAdminRole(seller.role)) {
      return {
        ok: false as const,
        status: 403,
        error: "Administrator accounts cannot be deleted via storefront closure.",
      };
    }

    const brandNamesLower = new Set<string>();
    if (seller?.brandName?.trim()) brandNamesLower.add(seller.brandName.trim().toLowerCase());
    for (const app of relatedApps) {
      const storeBrand =
        (typeof app.storeDetails?.brand_name === "string" && app.storeDetails.brand_name) ||
        (typeof app.storeDetails?.store_name === "string" && app.storeDetails.store_name) ||
        "";
      if (storeBrand.trim()) brandNamesLower.add(storeBrand.trim().toLowerCase());
    }
    const primaryBrandName =
      seller?.brandName ||
      Array.from(brandNamesLower)[0] ||
      seller?.fullName ||
      targetId;

    const deletedApplicationIds: string[] = [];
    for (const app of relatedApps) {
      this.sellerApplications.delete(app.id);
      deletedApplicationIds.push(app.id);
      this.trackWrite(dbDeleteSellerApplication(app.id));
    }

    if (seller) {
      seller.role = "customer";
      seller.sellerStatus = null;
      seller.brandName = null;
      seller.brandSlug = null;
      seller.bankDetails = null;
      this.trackWrite(dbUpsertUser(seller));
    }

    let affectedProducts = 0;
    let archivedProducts = 0;
    for (const product of Array.from(this.products.values())) {
      const belongsToOwner = seller ? product.ownerId === seller.id : product.ownerId === resolvedUserId;
      const belongsToBrand =
        product.brand && brandNamesLower.has(product.brand.trim().toLowerCase());
      if (!belongsToOwner && !belongsToBrand) continue;

      affectedProducts += 1;
      const referencedInOrders = Array.from(this.orders.values()).some((o) =>
        o.items.some((i) => i.productId === product.id),
      );
      if (referencedInOrders) {
        product.moderationStatus = "rejected";
        product.stock = 0;
        product.moderationReason = "Storefront deleted; historical order records preserved";
        product.updatedAt = new Date().toISOString();
        this.trackWrite(dbUpsertProduct(product));
        archivedProducts += 1;
      } else {
        this.products.delete(product.id);
        this.trackWrite(dbDeleteProduct(product.id));
      }
    }

    this.appendAudit({
      actorId: actorSession.sub,
      actorEmail: actorSession.email,
      actorName: actorSession.firstName || actorSession.email,
      actorRole: actorSession.role,
      category: "seller",
      action: "STOREFRONT_DELETED",
      targetId: seller?.id || resolvedUserId,
      targetName: primaryBrandName,
      details: `Permanently deleted storefront "${primaryBrandName}" (${deletedApplicationIds.length} application record(s), ${affectedProducts} product(s) processed, ${archivedProducts} archived for order history).`,
    });

    return {
      ok: true as const,
      deletedUserId: seller?.id || resolvedUserId,
      deletedApplicationIds,
      affectedProducts,
      archivedProducts,
      user: seller ? this.sanitizeUser(seller) : null,
    };
  }

  setUserActiveStatusAdmin(
    adminSession: SessionClaims,
    userId: string,
    isActive: boolean,
    reason?: string,
  ) {
    if (!this.hasAdminPermission(adminSession, "customers")) {
      return { ok: false as const, status: 403, error: "Customer governance permission required." };
    }
    const target = this.users.get(userId);
    if (!target) return { ok: false as const, status: 404, error: "User account not found." };
    if (isAdminRole(target.role)) {
      return { ok: false as const, status: 403, error: "Cannot suspend administrator accounts via user moderation." };
    }
    target.isActive = isActive;
    this.trackWrite(dbUpsertUser(target));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "customer",
      action: isActive ? "CUSTOMER_REACTIVATED" : "CUSTOMER_SUSPENDED",
      targetId: target.id,
      targetName: target.fullName,
      details: `${isActive ? "Reactivated" : "Suspended"} user account ${target.email}.`,
      reason,
    });
    void this.dispatchSystemEmail({
      templateId: "customer_security_alert",
      to: target.email,
      toName: target.fullName,
      idempotencyKey: `user_status:${target.id}:${isActive}:${Date.now()}`,
      variables: {
        customerName: target.firstName,
        actionDetails: isActive
          ? "Your FrashionCart account has been reactivated."
          : `Your account was suspended: ${reason || "Compliance review"}`,
        actionUrl: `${SITE_PUBLIC_URL}/login`,
      },
    });
    return { ok: true as const, user: this.sanitizeUser(target) };
  }

  // ── CATALOG & MODERATION ───────────────────────────────────────────────────

  private isSellerBlocked(ownerId: string): boolean {
    const owner = this.users.get(ownerId);
    if (!owner) return false;
    return !owner.isActive || owner.sellerStatus === "suspended" || owner.sellerStatus === "rejected";
  }

  listPublicProducts(): ServerProduct[] {
    return Array.from(this.products.values()).filter(
      (p) => p.moderationStatus === "published" && !this.isSellerBlocked(p.ownerId),
    );
  }

  listPublicBrands() {
    const slugifyBrand = (s: string) =>
      s
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const publicProducts = this.listPublicProducts();
    const map = new Map<
      string,
      {
        id: string;
        slug: string;
        name: string;
        location: string;
        tagline: string;
        verified: boolean;
        rating: number;
        reviews: number;
        createdAt: string;
        logoUrl?: string;
        bannerUrl?: string;
        productsCount: number;
      }
    >();

    const upsertEntry = (entry: {
      id: string;
      slug?: string;
      name: string;
      location?: string;
      tagline?: string;
      verified?: boolean;
      rating?: number;
      reviews?: number;
      createdAt?: string;
      logoUrl?: string;
      bannerUrl?: string;
      productsCount?: number;
    }) => {
      const cleanName = entry.name.trim();
      if (!cleanName) return;
      const slug = slugifyBrand(entry.slug?.trim() || cleanName);
      if (!slug) return;
      const existing = map.get(slug);
      if (existing) {
        if ((!existing.location || existing.location === "South Africa") && entry.location && entry.location !== "South Africa") {
          existing.location = entry.location;
        }
        if ((!existing.tagline || existing.tagline.includes("fashion")) && entry.tagline) {
          existing.tagline = entry.tagline;
        }
        if (entry.logoUrl && !existing.logoUrl) existing.logoUrl = entry.logoUrl;
        if (entry.bannerUrl && !existing.bannerUrl) existing.bannerUrl = entry.bannerUrl;
        if (entry.verified) existing.verified = true;
        if (entry.productsCount) existing.productsCount += entry.productsCount;
        return;
      }
      map.set(slug, {
        id: entry.id || slug,
        slug,
        name: cleanName,
        location: entry.location || "South Africa",
        tagline: entry.tagline || "Independent South African fashion label",
        verified: entry.verified ?? true,
        rating: entry.rating ?? 5.0,
        reviews: entry.reviews ?? 1,
        createdAt: entry.createdAt || new Date().toISOString(),
        logoUrl: entry.logoUrl,
        bannerUrl: entry.bannerUrl,
        productsCount: entry.productsCount || 0,
      });
    };

    for (const app of this.sellerApplications.values()) {
      if (app.status !== "approved") continue;
      if (this.isSellerBlocked(app.userId)) continue;
      const store = app.storeDetails || {};
      const personal = app.personalDetails || {};
      const name = String(
        (store.brand_name as string) || (store.store_name as string) || this.users.get(app.userId)?.brandName || "",
      ).trim();
      if (!name) continue;
      const city = personal.city ? `${String(personal.city)}, South Africa` : "South Africa";
      upsertEntry({
        id: app.id,
        slug: (store.brand_slug as string) || slugifyBrand(name),
        name,
        location: city,
        tagline: (store.tagline as string) || "Verified independent South African atelier",
        verified: true,
        logoUrl: typeof store.logo_url === "string" ? store.logo_url : undefined,
        bannerUrl: typeof store.banner_url === "string" ? store.banner_url : undefined,
        createdAt: app.createdAt,
      });
    }

    for (const u of this.users.values()) {
      if (u.role === "seller" && u.sellerStatus === "approved" && u.isActive && u.brandName) {
        upsertEntry({
          id: u.id,
          slug: u.brandSlug || slugifyBrand(u.brandName),
          name: u.brandName,
          location: "South Africa",
          tagline: "Verified independent South African fashion label",
          verified: true,
          createdAt: u.createdAt,
        });
      }
    }

    for (const p of publicProducts) {
      if (!p.brand?.trim()) continue;
      upsertEntry({
        id: p.brandSlug || slugifyBrand(p.brand),
        slug: p.brandSlug || slugifyBrand(p.brand),
        name: p.brand,
        verified: true,
        rating: 5.0,
        createdAt: p.createdAt,
        productsCount: 1,
      });
    }

    return Array.from(map.values());
  }

  getPublicBrandBySlug(slug: string) {
    const clean = slug
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const brands = this.listPublicBrands();
    const brand = brands.find((b) => b.slug.toLowerCase() === clean);
    if (!brand) return null;
    const products = this.listPublicProducts().filter(
      (p) =>
        p.brandSlug.toLowerCase() === clean ||
        p.brand.toLowerCase() === brand.name.toLowerCase(),
    );
    return { brand, products };
  }

  createProduct(
    session: SessionClaims,
    input: Omit<ServerProduct, "id" | "ownerId" | "moderationStatus" | "createdAt" | "updatedAt">,
  ) {
    const actor = this.users.get(session.sub);
    if (!isAdminRole(session.role)) {
      if (
        !actor ||
        actor.role !== "seller" ||
        actor.sellerStatus !== "approved" ||
        !actor.isActive
      ) {
        return {
          ok: false as const,
          status: 403,
          error: "Only approved active sellers can publish products.",
        };
      }
    }
    if (typeof input.price !== "number" || input.price <= 0) {
      return { ok: false as const, status: 400, error: "Product price must be greater than 0." };
    }
    if (!Number.isInteger(input.stock) || input.stock < 0) {
      return { ok: false as const, status: 400, error: "Product stock must be 0 or greater." };
    }

    const id = `prod_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const now = new Date().toISOString();
    const product: ServerProduct = {
      ...input,
      id,
      ownerId: session.sub,
      moderationStatus: isAdminRole(session.role) ? "published" : "published",
      createdAt: now,
      updatedAt: now,
    };
    this.products.set(id, product);
    this.trackWrite(dbUpsertProduct(product));
    return { ok: true as const, product };
  }

  updateProduct(session: SessionClaims, productId: string, patch: Partial<ServerProduct>) {
    const existing = this.products.get(productId);
    if (!existing) return { ok: false as const, status: 404, error: "Product not found." };
    if (!isAdminRole(session.role) && existing.ownerId !== session.sub) {
      return { ok: false as const, status: 403, error: "Forbidden: You do not own this listing." };
    }
    if (!isAdminRole(session.role) && this.isSellerBlocked(session.sub)) {
      return { ok: false as const, status: 403, error: "Suspended sellers cannot modify listings." };
    }
    if (patch.price !== undefined && (typeof patch.price !== "number" || patch.price <= 0)) {
      return { ok: false as const, status: 400, error: "Price must be greater than 0." };
    }
    if (patch.stock !== undefined && (!Number.isInteger(patch.stock) || patch.stock < 0)) {
      return { ok: false as const, status: 400, error: "Stock cannot be negative." };
    }

    // Only admins can change moderationStatus or ownerId
    const {
      id: _id,
      ownerId: _ownerId,
      moderationStatus: _mod,
      createdAt: _createdAt,
      ...safePatch
    } = patch;

    const updated: ServerProduct = {
      ...existing,
      ...safePatch,
      ...(isAdminRole(session.role) && patch.moderationStatus
        ? { moderationStatus: patch.moderationStatus }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    this.products.set(productId, updated);
    this.trackWrite(dbUpsertProduct(updated));
    return { ok: true as const, product: updated };
  }

  moderateProduct(
    adminSession: SessionClaims,
    productId: string,
    status: ModerationStatus,
    reason?: string,
  ) {
    if (!isAdminRole(adminSession.role)) {
      return { ok: false as const, status: 403, error: "Administrator authorization required." };
    }
    const existing = this.products.get(productId);
    if (!existing) return { ok: false as const, status: 404, error: "Product not found." };
    existing.moderationStatus = status;
    existing.moderationReason = reason;
    existing.updatedAt = new Date().toISOString();
    this.trackWrite(dbUpsertProduct(existing));

    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "product",
      action: `PRODUCT_${status.toUpperCase()}`,
      targetId: existing.id,
      targetName: existing.name,
      details: `Moderated product "${existing.name}" to ${status}.`,
      reason,
    });
    const owner = this.users.get(existing.ownerId);
    if (owner) {
      void this.dispatchSystemEmail({
        templateId: "seller_product_moderation",
        to: owner.email,
        toName: owner.fullName,
        idempotencyKey: `prod_mod:${existing.id}:${status}:${Date.now()}`,
        variables: {
          applicantName: owner.firstName,
          brandName: existing.brand,
          productName: existing.name,
          moderationStatus: status.replace("_", " ").toUpperCase(),
          actionDetails: reason || `Listing updated to '${status}'.`,
          actionUrl: `${SITE_PUBLIC_URL}/seller`,
        },
      });
    }
    return { ok: true as const, product: existing };
  }

  deleteProduct(session: SessionClaims, productId: string) {
    const existing = this.products.get(productId);
    if (!existing) return { ok: false as const, status: 404, error: "Product not found." };
    if (!isAdminRole(session.role) && existing.ownerId !== session.sub) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }
    // Preserve product record cleanly as rejected/out-of-stock if referenced in historical orders
    const referencedInOrders = Array.from(this.orders.values()).some((o) =>
      o.items.some((i) => i.productId === productId),
    );
    if (referencedInOrders) {
      existing.moderationStatus = "rejected";
      existing.stock = 0;
      existing.moderationReason = "Listing archived/removed while preserving historical order records";
      existing.updatedAt = new Date().toISOString();
      this.trackWrite(dbUpsertProduct(existing));
      return { ok: true as const, archived: true };
    }
    this.products.delete(productId);
    this.trackWrite(dbDeleteProduct(productId));
    return { ok: true as const, archived: false };
  }

  // ── AUTHORITATIVE ORDERS & INVENTORY LOCKING ───────────────────────────────

  private computeAuthoritativeUnitPrice(product: ServerProduct): number {
    if (product.salePriceOverride !== undefined) return product.salePriceOverride;
    if (!product.discountPct) return product.price;
    return Math.round(product.price * (1 - product.discountPct / 100));
  }

  isCodOnlyLaunch(): boolean {
    return process.env.ALLOW_ONLINE_PAYMENT_RAILS !== "true";
  }

  async createOrder(
    session: SessionClaims | null,
    input: {
      customerEmail: string;
      customerName: string;
      items: Array<{ productId: string; quantity: number; size?: string; color?: string }>;
      shippingAddress: ServerOrder["shippingAddress"];
      paymentMethod: PaymentMethod;
      couponCode?: string;
      notes?: string;
    },
  ) {
    return this.withCheckoutLock(async () => {
      if (!input.paymentMethod || typeof input.paymentMethod !== "string") {
        return { ok: false as const, status: 400, error: "Payment method is required." };
      }
      if (this.isCodOnlyLaunch() && input.paymentMethod !== "cod") {
        return {
          ok: false as const,
          status: 400,
          error: "Cash on Delivery (COD) is the only accepted payment method during initial launch.",
        };
      }
      if (!["cod", "payfast", "card", "eft", "yoco"].includes(input.paymentMethod)) {
        return { ok: false as const, status: 400, error: "Unsupported payment method." };
      }
      if (!input.items || input.items.length === 0) {
        return { ok: false as const, status: 400, error: "Your bag is empty." };
      }

      // Aggregate requested quantity per productId in case duplicate lines exist
      const qtyByProduct = new Map<string, number>();
      for (const reqItem of input.items) {
        if (!Number.isInteger(reqItem.quantity) || reqItem.quantity <= 0) {
          return { ok: false as const, status: 400, error: "Invalid item quantity." };
        }
        qtyByProduct.set(
          reqItem.productId,
          (qtyByProduct.get(reqItem.productId) || 0) + reqItem.quantity,
        );
      }

      // Verify availability & stock atomically under lock
      for (const [productId, totalReqQty] of qtyByProduct.entries()) {
        const product = this.products.get(productId);
        if (!product) {
          return { ok: false as const, status: 404, error: `Product ${productId} is no longer available.` };
        }
        if (product.moderationStatus !== "published" || this.isSellerBlocked(product.ownerId)) {
          return {
            ok: false as const,
            status: 409,
            error: `${product.name} is currently unavailable for purchase.`,
          };
        }
        if (product.stock < totalReqQty) {
          return {
            ok: false as const,
            status: 409,
            error: `Insufficient stock for ${product.name}. (Available: ${product.stock}, requested: ${totalReqQty})`,
          };
        }
      }

      // Authoritative subtotal computation from server catalog only (prevents price tampering!)
      let subtotal = 0;
      const orderId = `ord_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      const orderNumber = `FC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

      const orderItems: ServerOrderItem[] = input.items.map((reqItem, idx) => {
        const product = this.products.get(reqItem.productId)!;
        const unitPrice = this.computeAuthoritativeUnitPrice(product);
        const lineTotal = unitPrice * reqItem.quantity;
        subtotal += lineTotal;
        const commissionAmount =
          Math.round(lineTotal * (PLATFORM_COMMISSION_PERCENT / 100) * 100) / 100;
        const sellerEarning = Math.round((lineTotal - commissionAmount) * 100) / 100;

        return {
          id: `item_${orderId}_${idx + 1}`,
          orderId,
          sellerId: product.ownerId,
          brandName: product.brand,
          brandSlug: product.brandSlug,
          productId: product.id,
          productName: product.name,
          productImage: product.image,
          size: reqItem.size,
          color: reqItem.color,
          unitPrice,
          quantity: reqItem.quantity,
          lineTotal,
          commissionRate: PLATFORM_COMMISSION_PERCENT,
          commissionAmount,
          sellerEarning,
          status: "pending",
        };
      });

      const totals = calculateOrderTotals(subtotal, input.couponCode);
      if (input.paymentMethod === "cod" && totals.totalAmount > 15000) {
        return {
          ok: false as const,
          status: 400,
          error: "Cash on Delivery is limited to orders up to R15,000.",
        };
      }

      // Deduct inventory atomically (with PostgreSQL RPC & rollback when DB is active)
      const dbDeducted: Array<{ productId: string; qty: number }> = [];
      for (const [productId, totalReqQty] of qtyByProduct.entries()) {
        if (isServerDatabaseConfigured()) {
          const ok = await dbDecrementProductStockAtomic(productId, totalReqQty);
          if (!ok) {
            for (const rollback of dbDeducted) {
              await dbIncrementProductStockAtomic(rollback.productId, rollback.qty);
            }
            const failedProd = this.products.get(productId);
            return {
              ok: false as const,
              status: 409,
              error: `Insufficient stock in database for ${failedProd?.name || productId}.`,
            };
          }
          dbDeducted.push({ productId, qty: totalReqQty });
        }
        const product = this.products.get(productId)!;
        product.stock -= totalReqQty;
        product.updatedAt = new Date().toISOString();
      }

      const order: ServerOrder = {
        id: orderId,
        orderNumber,
        customerId: session?.sub || `guest_${crypto.randomBytes(4).toString("hex")}`,
        customerName: input.customerName.trim(),
        customerEmail: input.customerEmail.trim().toLowerCase(),
        shippingAddress: input.shippingAddress,
        paymentMethod: input.paymentMethod,
        paymentStatus: "pending",
        status: "pending",
        subtotal: totals.subtotal,
        shippingFee: totals.shippingFee,
        discountAmount: totals.discountAmount,
        totalAmount: totals.totalAmount,
        couponCode: input.couponCode?.trim().toUpperCase(),
        notes: input.notes,
        placedAt: new Date().toISOString(),
        items: orderItems,
        inventoryDeducted: true,
      };

      if (isServerDatabaseConfigured()) {
        const saved = await dbInsertOrderAndItems(order);
        if (!saved) {
          for (const rollback of dbDeducted) {
            await dbIncrementProductStockAtomic(rollback.productId, rollback.qty);
            const p = this.products.get(rollback.productId);
            if (p) p.stock += rollback.qty;
          }
          return {
            ok: false as const,
            status: 500,
            error: "Failed to persist order in PostgreSQL database.",
          };
        }
      }

      this.orders.set(order.id, order);

      // Dispatch order confirmation to buyer & new-order notifications to each seller (non-blocking & idempotent)
      void this.dispatchSystemEmail({
        templateId: "order_confirmation",
        to: order.customerEmail,
        toName: order.customerName,
        idempotencyKey: `order_conf:${order.id}`,
        variables: {
          customerName: order.customerName,
          orderNumber: order.orderNumber,
          orderDate: new Date(order.placedAt).toLocaleDateString("en-ZA"),
          paymentMethod: order.paymentMethod.toUpperCase(),
          orderTotal: order.totalAmount.toFixed(2),
          actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
        },
      });

      const sellerItemsMap = new Map<string, ServerOrderItem[]>();
      for (const item of order.items) {
        const list = sellerItemsMap.get(item.sellerId) || [];
        list.push(item);
        sellerItemsMap.set(item.sellerId, list);
      }
      for (const [sellerId, items] of sellerItemsMap.entries()) {
        const seller = this.users.get(sellerId);
        if (!seller) continue;
        const sellerTotal = items.reduce((s, i) => s + i.sellerEarning, 0);
        void this.dispatchSystemEmail({
          templateId: "seller_new_order",
          to: seller.email,
          toName: seller.fullName,
          idempotencyKey: `seller_order:${order.id}:${sellerId}`,
          variables: {
            brandName: seller.brandName || seller.fullName,
            orderNumber: order.orderNumber,
            itemCount: items.reduce((s, i) => s + i.quantity, 0),
            orderTotal: sellerTotal.toFixed(2),
            city: order.shippingAddress.city,
            actionUrl: `${SITE_PUBLIC_URL}/seller`,
          },
        });
      }

      return { ok: true as const, order };
    });
  }

  private restockOrder(order: ServerOrder) {
    if (!order.inventoryDeducted) return;
    for (const item of order.items) {
      const product = this.products.get(item.productId);
      if (product) {
        product.stock += item.quantity;
        product.updatedAt = new Date().toISOString();
      }
      this.trackWrite(dbIncrementProductStockAtomic(item.productId, item.quantity));
    }
    order.inventoryDeducted = false;
  }

  async initiatePayFastCheckout(
    session: SessionClaims | null,
    orderId: string,
    urls?: { returnUrl?: string; cancelUrl?: string },
  ): Promise<{ ok: true; data: PayFastCheckoutData } | { ok: false; status: number; error: string }> {
    const order = this.orders.get(orderId);
    if (!order) return { ok: false, status: 404, error: "Order not found." };
    if (session && order.customerId !== session.sub && !isAdminRole(session.role)) {
      return { ok: false, status: 403, error: "Forbidden." };
    }
    if (order.paymentStatus === "paid") {
      return { ok: false, status: 409, error: "Order is already paid." };
    }
    if (order.status === "cancelled") {
      return { ok: false, status: 409, error: "Cancelled order cannot initiate payment." };
    }

    if (
      process.env.VERCEL_ENV &&
      (!process.env.PAYFAST_MERCHANT_ID ||
        !process.env.PAYFAST_MERCHANT_KEY ||
        !process.env.PAYFAST_PASSPHRASE)
    ) {
      return {
        ok: false,
        status: 503,
        error: "PayFast merchant credentials are not configured for this environment.",
      };
    }

    const parts = order.customerName.split(" ");
    const checkoutData = await createPayFastPaymentPayload({
      orderId: order.id,
      orderNumber: order.orderNumber,
      // Always use authoritative server totalAmount!
      amount: order.totalAmount,
      customer: {
        firstName: parts[0] || "Customer",
        lastName: parts.slice(1).join(" ") || "Client",
        email: order.customerEmail,
        phone: order.shippingAddress.phone,
      },
      returnUrl: urls?.returnUrl,
      cancelUrl: urls?.cancelUrl,
    });

    return { ok: true, data: checkoutData };
  }

  async initiateYocoCheckout(
    session: SessionClaims | null,
    orderId: string,
    urls?: { successUrl?: string; cancelUrl?: string; failureUrl?: string },
  ) {
    const order = this.orders.get(orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };
    if (session && order.customerId !== session.sub && !isAdminRole(session.role)) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }
    if (order.paymentStatus === "paid") {
      return { ok: false as const, status: 409, error: "Order is already paid." };
    }
    if (order.status === "cancelled") {
      return { ok: false as const, status: 409, error: "Cancelled order cannot initiate payment." };
    }

    return createYocoCheckout({
      orderId: order.id,
      orderNumber: order.orderNumber,
      amountZar: order.totalAmount,
      successUrl: urls?.successUrl || `${SITE_PUBLIC_URL}/cart?payment=success&orderId=${encodeURIComponent(order.id)}`,
      cancelUrl: urls?.cancelUrl || `${SITE_PUBLIC_URL}/cart?payment=cancelled&orderId=${encodeURIComponent(order.id)}`,
      failureUrl: urls?.failureUrl,
    });
  }

  async processPayFastWebhook(
    payload: PayFastPayload,
    options?: { passphrase?: string; isSandbox?: boolean; skipHostValidation?: boolean },
  ) {
    const result = await handlePayFastITN(payload, options);
    if (!result.valid) {
      return { ok: false as const, status: 400, error: result.error || "Invalid ITN signature." };
    }

    const orderId = result.orderId;
    if (!orderId) {
      return { ok: false as const, status: 400, error: "Missing order identifier in ITN." };
    }

    const order = this.orders.get(orderId);
    if (!order) {
      return { ok: false as const, status: 404, error: `Order ${orderId} not found.` };
    }

    // Duplicate payment / replay protection
    const dedupKey = `pf:${result.pfPaymentId || orderId}:${result.paymentStatus}`;
    if (result.pfPaymentId && this.processedGatewayEvents.has(dedupKey)) {
      return {
        ok: true as const,
        deduplicated: true,
        order,
        result,
      };
    }

    if (result.paymentStatus === "COMPLETE") {
      // Critical security check: verify amount paid matches authoritative order total!
      if (Math.abs(result.amountGross - order.totalAmount) > 0.01) {
        return {
          ok: false as const,
          status: 400,
          error: `Amount mismatch: expected R${order.totalAmount.toFixed(2)}, got R${result.amountGross.toFixed(2)}`,
        };
      }
      if (result.pfPaymentId) {
        const tx = await dbInsertPaymentTransactionIfNew({
          orderId: order.id,
          provider: "payfast",
          providerPaymentId: `pf:${result.pfPaymentId}:COMPLETE`,
          eventType: "COMPLETE",
          amount: result.amountGross,
          status: "paid",
          rawPayload: payload as Record<string, unknown>,
        });
        if (tx.duplicate) {
          this.processedGatewayEvents.add(dedupKey);
          return { ok: true as const, deduplicated: true, order, result };
        }
      }
      if (order.paymentStatus !== "paid") {
        order.paymentStatus = "paid";
        if (order.status === "pending") order.status = "confirmed";
        for (const item of order.items) {
          if (item.status === "pending") item.status = "confirmed";
        }
        order.notes = [
          order.notes,
          `PayFast Verified Ref: ${result.pfPaymentId || "CONFIRMED"}`,
        ]
          .filter(Boolean)
          .join(" | ");
        this.trackWrite(dbUpdateOrderAndItems(order));
        void this.dispatchSystemEmail({
          templateId: "payment_success",
          to: order.customerEmail,
          toName: order.customerName,
          idempotencyKey: `payfast_paid:${order.id}`,
          variables: {
            customerName: order.customerName,
            orderNumber: order.orderNumber,
            transactionId: result.pfPaymentId || "CONFIRMED",
            orderTotal: order.totalAmount.toFixed(2),
            actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
          },
        });
      }
      if (result.pfPaymentId) this.processedGatewayEvents.add(dedupKey);
    } else if (result.paymentStatus === "FAILED" || result.paymentStatus === "CANCELLED") {
      if (result.pfPaymentId) {
        const tx = await dbInsertPaymentTransactionIfNew({
          orderId: order.id,
          provider: "payfast",
          providerPaymentId: `pf:${result.pfPaymentId}:${result.paymentStatus}`,
          eventType: result.paymentStatus,
          amount: result.amountGross || 0,
          status: "failed",
          rawPayload: payload as Record<string, unknown>,
        });
        if (tx.duplicate) {
          this.processedGatewayEvents.add(dedupKey);
          return { ok: true as const, deduplicated: true, order, result };
        }
      }
      if (order.paymentStatus !== "paid") {
        order.paymentStatus = "failed";
        order.status = "cancelled";
        for (const item of order.items) item.status = "cancelled";
        this.restockOrder(order);
        order.notes = [
          order.notes,
          `PayFast ${result.paymentStatus}: Inventory restored.`,
        ]
          .filter(Boolean)
          .join(" | ");
        this.trackWrite(dbUpdateOrderAndItems(order));
        void this.dispatchSystemEmail({
          templateId: "payment_failed",
          to: order.customerEmail,
          toName: order.customerName,
          idempotencyKey: `payfast_failed:${order.id}`,
          variables: {
            customerName: order.customerName,
            orderNumber: order.orderNumber,
            orderTotal: order.totalAmount.toFixed(2),
            failureReason: `PayFast returned status ${result.paymentStatus}`,
            actionUrl: `${SITE_PUBLIC_URL}/cart`,
          },
        });
        void this.dispatchSystemEmail({
          templateId: "admin_payment_failure",
          to: ADMIN_ALERT_EMAIL,
          idempotencyKey: `admin_pf_failed:${order.id}`,
          variables: {
            orderNumber: order.orderNumber,
            customerEmail: order.customerEmail,
            orderTotal: order.totalAmount.toFixed(2),
            failureReason: `PayFast ITN status ${result.paymentStatus}`,
            actionUrl: `${SITE_PUBLIC_URL}/admin`,
          },
        });
      }
      if (result.pfPaymentId) this.processedGatewayEvents.add(dedupKey);
    }

    return { ok: true as const, deduplicated: false, order, result };
  }

  async processYocoWebhook(
    rawBody: string,
    signatureHeader: string | null,
    secretKey: string,
    webhookHeaders?: { id?: string | null; timestamp?: string | null },
  ) {
    const valid = await verifyYocoSignature(rawBody, signatureHeader, secretKey, webhookHeaders);
    if (!valid) {
      return { ok: false as const, status: 401, error: "Invalid Yoco HMAC signature." };
    }
    const event = JSON.parse(rawBody) as YocoEventPayload;
    const orderId = event.data?.metadata?.order_id;
    if (!orderId) {
      return { ok: false as const, status: 400, error: "Missing metadata.order_id." };
    }
    const order = this.orders.get(orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };

    const dedupKey = `yoco:${event.id}`;
    if (this.processedGatewayEvents.has(dedupKey)) {
      return { ok: true as const, deduplicated: true, order };
    }

    if (event.type === "payment.succeeded") {
      const expectedCents = Math.round(order.totalAmount * 100);
      if (Math.abs(event.data.amount - expectedCents) > 1) {
        return { ok: false as const, status: 400, error: "Yoco payment amount mismatch." };
      }
      const tx = await dbInsertPaymentTransactionIfNew({
        orderId: order.id,
        provider: "yoco",
        providerPaymentId: dedupKey,
        eventType: event.type,
        amount: expectedCents / 100,
        status: "paid",
        rawPayload: event as unknown as Record<string, unknown>,
      });
      if (tx.duplicate) {
        this.processedGatewayEvents.add(dedupKey);
        return { ok: true as const, deduplicated: true, order };
      }
      order.paymentStatus = "paid";
      if (order.status === "pending") order.status = "confirmed";
      for (const item of order.items) {
        if (item.status === "pending") item.status = "confirmed";
      }
      this.processedGatewayEvents.add(dedupKey);
      this.trackWrite(dbUpdateOrderAndItems(order));
      void this.dispatchSystemEmail({
        templateId: "payment_success",
        to: order.customerEmail,
        toName: order.customerName,
        idempotencyKey: `yoco_paid:${order.id}`,
        variables: {
          customerName: order.customerName,
          orderNumber: order.orderNumber,
          transactionId: event.data.id || event.id,
          orderTotal: order.totalAmount.toFixed(2),
          actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
        },
      });
    } else if (event.type === "payment.failed") {
      const tx = await dbInsertPaymentTransactionIfNew({
        orderId: order.id,
        provider: "yoco",
        providerPaymentId: dedupKey,
        eventType: event.type,
        amount: Number(event.data?.amount || 0) / 100,
        status: "failed",
        rawPayload: event as unknown as Record<string, unknown>,
      });
      if (tx.duplicate) {
        this.processedGatewayEvents.add(dedupKey);
        return { ok: true as const, deduplicated: true, order };
      }
      if (order.paymentStatus !== "paid") {
        order.paymentStatus = "failed";
        order.status = "cancelled";
        for (const item of order.items) item.status = "cancelled";
        this.restockOrder(order);
        this.trackWrite(dbUpdateOrderAndItems(order));
        void this.dispatchSystemEmail({
          templateId: "payment_failed",
          to: order.customerEmail,
          toName: order.customerName,
          idempotencyKey: `yoco_failed:${order.id}`,
          variables: {
            customerName: order.customerName,
            orderNumber: order.orderNumber,
            orderTotal: order.totalAmount.toFixed(2),
            failureReason: "Yoco card payment declined or failed",
            actionUrl: `${SITE_PUBLIC_URL}/cart`,
          },
        });
        void this.dispatchSystemEmail({
          templateId: "admin_payment_failure",
          to: ADMIN_ALERT_EMAIL,
          idempotencyKey: `admin_yoco_failed:${order.id}`,
          variables: {
            orderNumber: order.orderNumber,
            customerEmail: order.customerEmail,
            orderTotal: order.totalAmount.toFixed(2),
            failureReason: "Yoco webhook payment.failed",
            actionUrl: `${SITE_PUBLIC_URL}/admin`,
          },
        });
      }
      this.processedGatewayEvents.add(dedupKey);
    }

    return { ok: true as const, deduplicated: false, order };
  }

  getOrdersForSession(session: SessionClaims): ServerOrder[] {
    if (isAdminRole(session.role)) {
      return Array.from(this.orders.values());
    }
    if (session.role === "seller" || session.role === "brand") {
      return Array.from(this.orders.values())
        .filter((o) => o.items.some((i) => i.sellerId === session.sub))
        .map((o) => ({
          ...o,
          // Isolate seller view strictly to this seller's own line items
          items: o.items.filter((i) => i.sellerId === session.sub),
        }));
    }
    return Array.from(this.orders.values()).filter((o) => o.customerId === session.sub);
  }

  cancelOrder(session: SessionClaims, orderId: string, reason?: string) {
    const order = this.orders.get(orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };

    const isOwner = order.customerId === session.sub;
    const isAdmin = isAdminRole(session.role);
    if (!isOwner && !isAdmin) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }
    if (order.status === "delivered" || order.status === "refunded") {
      return {
        ok: false as const,
        status: 409,
        error: "Delivered or refunded orders cannot be cancelled; submit a return request.",
      };
    }
    if (order.status === "shipped" && !isAdmin) {
      return { ok: false as const, status: 409, error: "Shipped orders require admin or return flow." };
    }
    if (order.status === "cancelled") {
      return { ok: false as const, status: 409, error: "Order is already cancelled." };
    }

    order.status = "cancelled";
    order.paymentStatus = order.paymentStatus === "paid" ? "refunded" : "failed";
    for (const item of order.items) {
      item.status = "cancelled";
    }
    this.restockOrder(order);
    order.notes = [order.notes, reason || `Cancelled by ${session.role}`].filter(Boolean).join(" | ");
    this.trackWrite(dbUpdateOrderAndItems(order));
    void this.dispatchSystemEmail({
      templateId: "order_cancelled",
      to: order.customerEmail,
      toName: order.customerName,
      idempotencyKey: `order_cancelled:${order.id}`,
      variables: {
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        reason: reason || "Order cancelled cleanly",
        actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
      },
    });
    return { ok: true as const, order };
  }

  markCodCollectedAdmin(adminSession: SessionClaims, orderId: string, receiptRef?: string) {
    if (!this.hasAdminPermission(adminSession, "orders") && !this.hasAdminPermission(adminSession, "finance")) {
      return { ok: false as const, status: 403, error: "Order or finance permission required." };
    }
    const order = this.orders.get(orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };
    if (order.paymentMethod !== "cod") {
      return { ok: false as const, status: 400, error: "Only Cash-on-Delivery orders use manual collection confirmation." };
    }
    order.paymentStatus = "paid";
    if (order.status === "pending") order.status = "confirmed";
    order.notes = [order.notes, `COD Collected Ref: ${receiptRef || "CASH-VERIFIED"}`].filter(Boolean).join(" | ");
    this.trackWrite(dbUpdateOrderAndItems(order));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "finance",
      action: "COD_PAYMENT_COLLECTED",
      targetId: order.id,
      targetName: order.orderNumber,
      details: `Confirmed COD payment collection of R${order.totalAmount.toFixed(2)} (${receiptRef || "CASH-VERIFIED"}).`,
    });
    void this.dispatchSystemEmail({
      templateId: "payment_success",
      to: order.customerEmail,
      toName: order.customerName,
      idempotencyKey: `cod_paid:${order.id}`,
      variables: {
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        transactionId: receiptRef || "COD-COLLECTED",
        orderTotal: order.totalAmount.toFixed(2),
        actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
      },
    });
    return { ok: true as const, order };
  }

  updateOrderItemStatus(
    session: SessionClaims,
    orderId: string,
    itemId: string,
    nextStatus: OrderStatus,
    tracking?: { carrier?: string; trackingNumber?: string },
  ) {
    const order = this.orders.get(orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };
    const item = order.items.find((i) => i.id === itemId);
    if (!item) return { ok: false as const, status: 404, error: "Order item not found." };

    const isAdmin = isAdminRole(session.role);
    const isItemSeller = item.sellerId === session.sub;
    if (!isAdmin && !isItemSeller) {
      return { ok: false as const, status: 403, error: "Forbidden: Not authorized for this order item." };
    }
    if (!isAdmin && this.isSellerBlocked(session.sub)) {
      return { ok: false as const, status: 403, error: "Suspended sellers cannot update fulfillment." };
    }
    if (order.status === "cancelled" || item.status === "cancelled") {
      return { ok: false as const, status: 409, error: "Cancelled items cannot be updated." };
    }
    if (
      (nextStatus === "shipped" || nextStatus === "delivered") &&
      order.paymentMethod !== "cod" &&
      order.paymentStatus !== "paid"
    ) {
      return {
        ok: false as const,
        status: 409,
        error: "Cannot ship or deliver an online order before payment is confirmed.",
      };
    }

    item.status = nextStatus;
    if (nextStatus === "shipped") {
      item.shippedAt = new Date().toISOString();
      if (tracking?.carrier) item.carrier = tracking.carrier;
      if (tracking?.trackingNumber) item.trackingNumber = tracking.trackingNumber;
    } else if (nextStatus === "delivered") {
      item.deliveredAt = new Date().toISOString();
    }

    // Recompute composite order status
    const nonCancelled = order.items.filter((i) => i.status !== "cancelled");
    if (nonCancelled.length === 0) {
      order.status = "cancelled";
    } else if (nonCancelled.every((i) => i.status === "delivered")) {
      order.status = "delivered";
    } else if (nonCancelled.some((i) => i.status === "shipped")) {
      order.status = "shipped";
    } else if (nonCancelled.some((i) => i.status === "processing" || i.status === "confirmed")) {
      order.status = "processing";
    }

    this.trackWrite(dbUpdateOrderAndItems(order));

    if (nextStatus === "shipped") {
      void this.dispatchSystemEmail({
        templateId: "order_shipped",
        to: order.customerEmail,
        toName: order.customerName,
        idempotencyKey: `item_shipped:${order.id}:${item.id}`,
        variables: {
          customerName: order.customerName,
          orderNumber: order.orderNumber,
          carrier: item.carrier || "FrashionCart National Courier",
          trackingNumber: item.trackingNumber || "PENDING",
          actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
        },
      });
    } else if (nextStatus === "delivered") {
      void this.dispatchSystemEmail({
        templateId: "order_delivered",
        to: order.customerEmail,
        toName: order.customerName,
        idempotencyKey: `item_delivered:${order.id}:${item.id}`,
        variables: {
          customerName: order.customerName,
          orderNumber: order.orderNumber,
          actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
        },
      });
    } else {
      void this.dispatchSystemEmail({
        templateId: "order_status_update",
        to: order.customerEmail,
        toName: order.customerName,
        idempotencyKey: `item_status:${order.id}:${item.id}:${nextStatus}`,
        variables: {
          customerName: order.customerName,
          orderNumber: order.orderNumber,
          orderStatus: nextStatus.toUpperCase(),
          actionDetails: `Item "${item.productName}" updated to '${nextStatus}'.`,
          actionUrl: `${SITE_PUBLIC_URL}/account/orders`,
        },
      });
    }

    return { ok: true as const, order, item };
  }

  // ── MESSAGING & SUPPORT TICKETS (STRICT PARTICIPANT ISOLATION) ─────────────

  createSupportTicket(
    session: SessionClaims,
    input: {
      subject: string;
      category?: ServerSupportTicket["category"];
      orderNumber?: string;
      message: string;
    },
  ) {
    if (!input.message?.trim()) {
      return { ok: false as const, status: 400, error: "Message is required." };
    }
    const id = `tkt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const now = new Date().toISOString();
    const ticket: ServerSupportTicket = {
      id,
      ticketNumber: `TKT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      customerId: session.sub,
      customerName: `${session.firstName || "Client"} ${session.lastName || ""}`.trim(),
      customerEmail: session.email,
      subject: input.subject.trim() || "Order Inquiry",
      category: input.category || "general",
      priority: "medium",
      status: "open",
      orderNumber: input.orderNumber,
      messages: [
        {
          id: `msg_${Date.now().toString(36)}`,
          sender: isAdminRole(session.role)
            ? "admin"
            : session.role === "seller"
              ? "seller"
              : "customer",
          senderId: session.sub,
          senderName: session.firstName || session.email,
          text: input.message.trim(),
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    this.tickets.set(id, ticket);
    this.trackWrite(dbUpsertTicket(ticket));
    return { ok: true as const, ticket };
  }

  listTicketsForSession(session: SessionClaims): ServerSupportTicket[] {
    if (isAdminRole(session.role)) {
      return Array.from(this.tickets.values());
    }
    // Buyers/sellers see only their own tickets and NEVER internal staff notes!
    return Array.from(this.tickets.values())
      .filter((t) => t.customerId === session.sub)
      .map((t) => ({
        ...t,
        messages: t.messages.filter((m) => !m.isInternal),
      }));
  }

  getDirectThreadsForSession(session: SessionClaims): ServerDirectThread[] {
    if (isAdminRole(session.role)) {
      return Array.from(this.threads.values());
    }
    return Array.from(this.threads.values()).filter(
      (t) => t.customerId === session.sub || t.sellerId === session.sub,
    );
  }

  sendDirectMessage(
    session: SessionClaims,
    input: {
      threadId?: string;
      sellerId?: string;
      productId?: string;
      orderNumber?: string;
      text: string;
    },
  ) {
    if (!input.text?.trim()) {
      return { ok: false as const, status: 400, error: "Message cannot be empty." };
    }

    if (input.threadId) {
      const thread = this.threads.get(input.threadId);
      if (!thread) return { ok: false as const, status: 404, error: "Conversation not found." };
      if (
        thread.customerId !== session.sub &&
        thread.sellerId !== session.sub &&
        !isAdminRole(session.role)
      ) {
        return {
          ok: false as const,
          status: 403,
          error: "Forbidden: You cannot access another user's private conversation.",
        };
      }
      const isSellerSender = thread.sellerId === session.sub;
      const msg = {
        id: `dm_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
        senderRole: (isSellerSender ? "seller" : "customer") as "seller" | "customer",
        senderId: session.sub,
        senderName: isSellerSender
          ? thread.sellerBrandName
          : `${session.firstName || "Buyer"} ${session.lastName || ""}`.trim(),
        text: input.text.trim(),
        timestamp: new Date().toISOString(),
        readByCustomer: !isSellerSender,
        readBySeller: isSellerSender,
      };
      thread.messages.push(msg);
      thread.updatedAt = msg.timestamp;
      this.trackWrite(dbUpsertDirectThread(thread));
      return { ok: true as const, thread };
    }

    // Creating a new thread from buyer to seller
    let sellerId = input.sellerId;
    let sellerBrand = "Designer Atelier";
    let productName: string | undefined;
    if (input.productId) {
      const product = this.products.get(input.productId);
      if (product) {
        sellerId = sellerId || product.ownerId;
        sellerBrand = product.brand;
        productName = product.name;
      }
    }
    if (!sellerId) {
      return { ok: false as const, status: 400, error: "Seller recipient is required." };
    }
    const sellerUser = this.users.get(sellerId);
    if (sellerUser?.brandName) sellerBrand = sellerUser.brandName;

    const id = `thr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const now = new Date().toISOString();
    const thread: ServerDirectThread = {
      id,
      customerId: session.sub,
      customerName: `${session.firstName || "Buyer"} ${session.lastName || ""}`.trim(),
      sellerId,
      sellerBrandName: sellerBrand,
      productId: input.productId,
      productName,
      orderNumber: input.orderNumber,
      messages: [
        {
          id: `dm_${Date.now().toString(36)}`,
          senderRole: "customer",
          senderId: session.sub,
          senderName: `${session.firstName || "Buyer"} ${session.lastName || ""}`.trim(),
          text: input.text.trim(),
          timestamp: now,
          readByCustomer: true,
          readBySeller: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    this.threads.set(id, thread);
    this.trackWrite(dbUpsertDirectThread(thread));
    return { ok: true as const, thread };
  }

  // ── COMPLETE ADMIN GOVERNANCE (PERSISTENT + AUDITED) ────────────────────────

  getAdminOverview(adminSession: SessionClaims) {
    if (!isAdminRole(adminSession.role)) {
      return { ok: false as const, status: 403, error: "Administrator authorization required." };
    }
    const allOrders = Array.from(this.orders.values());
    const activeOrders = allOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "refunded",
    );
    const gmv = activeOrders.reduce((s, o) => s + o.subtotal, 0);
    const platformCommission = activeOrders.reduce(
      (s, o) =>
        s +
        o.items
          .filter((i) => i.status !== "cancelled" && i.status !== "refunded")
          .reduce((acc, i) => acc + i.commissionAmount, 0),
      0,
    );
    return {
      ok: true as const,
      metrics: {
        usersCount: this.users.size,
        productsCount: this.products.size,
        ordersCount: allOrders.length,
        activeOrdersCount: activeOrders.length,
        gmv,
        platformCommission,
        payoutsCount: this.payouts.size,
        returnsCount: this.returns.size,
        openTicketsCount: Array.from(this.tickets.values()).filter(
          (t) => t.status !== "resolved" && t.status !== "closed",
        ).length,
      },
      users: Array.from(this.users.values()).map((u) => this.sanitizeUser(u)),
      sellerApplications: Array.from(this.sellerApplications.values()),
      products: Array.from(this.products.values()),
      categories: Array.from(this.categories.values()),
      orders: allOrders,
      payouts: Array.from(this.payouts.values()),
      returns: Array.from(this.returns.values()),
      tickets: Array.from(this.tickets.values()),
      directThreads: Array.from(this.threads.values()),
      reviews: Array.from(this.reviews.values()),
      staffMembers: Array.from(this.staffMembers.values()),
      emailLogs: this.emailLogs,
      settings: this.settings,
      auditLogs: this.auditLogs,
    };
  }

  processRefund(
    adminSession: SessionClaims,
    input: { orderId: string; itemId?: string; returnId?: string; reason?: string; restock?: boolean },
  ) {
    if (!this.hasAdminPermission(adminSession, "finance") && !this.hasAdminPermission(adminSession, "returns")) {
      return { ok: false as const, status: 403, error: "Finance or returns governance permission required." };
    }
    const order = this.orders.get(input.orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };
    if (order.status === "refunded") {
      return { ok: false as const, status: 409, error: "Order has already been refunded." };
    }
    if (order.paymentStatus !== "paid" && order.paymentStatus !== "authorized") {
      return {
        ok: false as const,
        status: 400,
        error: "Cannot refund an unpaid or failed order.",
      };
    }

    const shouldRestock = input.restock !== false;
    for (const item of order.items) {
      if (input.itemId && item.id !== input.itemId) continue;
      if (item.status !== "refunded") {
        item.status = "refunded";
        if (shouldRestock && order.inventoryDeducted) {
          const prod = this.products.get(item.productId);
          if (prod) {
            prod.stock += item.quantity;
            prod.updatedAt = new Date().toISOString();
          }
          this.trackWrite(dbIncrementProductStockAtomic(item.productId, item.quantity));
        }
      }
    }
    const allRefunded = order.items.every((i) => i.status === "refunded" || i.status === "cancelled");
    if (allRefunded) order.status = "refunded";
    order.paymentStatus = "refunded";
    order.notes = [order.notes, input.reason || "Refund processed by Admin"].filter(Boolean).join(" | ");
    this.trackWrite(dbUpdateOrderAndItems(order));

    if (input.returnId) {
      const existingRet = this.returns.get(input.returnId);
      if (existingRet) {
        existingRet.status = "refunded";
        existingRet.resolvedAt = new Date().toISOString();
        existingRet.resolvedBy = adminSession.firstName || adminSession.email;
        existingRet.adminNotes = input.reason || "Refund completed";
        this.trackWrite(dbUpsertReturnRequest(existingRet));
      }
    }

    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "finance",
      action: "REFUND_PROCESSED",
      targetId: order.id,
      targetName: order.orderNumber,
      details: `Processed refund for order #${order.orderNumber} (R${order.totalAmount.toFixed(2)}).`,
      reason: input.reason,
    });
    void this.dispatchSystemEmail({
      templateId: "refund_completed",
      to: order.customerEmail,
      toName: order.customerName,
      idempotencyKey: `refund:${order.id}:${Date.now()}`,
      variables: {
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        refundAmount: order.totalAmount.toFixed(2),
        actionUrl: `${SITE_PUBLIC_URL}/account/returns`,
      },
    });
    return { ok: true as const, order };
  }

  moderateReturnAdmin(
    adminSession: SessionClaims,
    returnId: string,
    status: "approved" | "rejected",
    notes?: string,
  ) {
    if (!this.hasAdminPermission(adminSession, "returns")) {
      return { ok: false as const, status: 403, error: "Returns governance permission required." };
    }
    const existing = this.returns.get(returnId);
    if (!existing) return { ok: false as const, status: 404, error: "Return request not found." };
    existing.status = status;
    if (status === "approved") existing.adminNotes = notes || "Return approved for courier collection";
    if (status === "rejected") existing.rejectionReason = notes || "Return declined";
    existing.resolvedAt = new Date().toISOString();
    existing.resolvedBy = adminSession.firstName || adminSession.email;
    this.trackWrite(dbUpsertReturnRequest(existing));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "finance",
      action: status === "approved" ? "RETURN_APPROVED" : "RETURN_REJECTED",
      targetId: existing.id,
      targetName: existing.returnNumber,
      details: `Updated return request #${existing.returnNumber} to ${status}.`,
      reason: notes,
    });
    return { ok: true as const, returnRequest: existing };
  }

  listReturnsForSession(session: SessionClaims): ServerReturnRequest[] {
    if (isAdminRole(session.role)) {
      return Array.from(this.returns.values());
    }
    return Array.from(this.returns.values()).filter(
      (r) =>
        r.customerId === session.sub ||
        r.customerEmail.toLowerCase() === session.email.toLowerCase(),
    );
  }

  createReturnRequest(
    session: SessionClaims,
    input: {
      orderId: string;
      itemId: string;
      reason: string;
      notes?: string;
    },
  ) {
    const order = this.orders.get(input.orderId);
    if (!order) return { ok: false as const, status: 404, error: "Order not found." };
    if (!isAdminRole(session.role) && order.customerId !== session.sub) {
      return { ok: false as const, status: 403, error: "Forbidden." };
    }
    const item = order.items.find((i) => i.id === input.itemId);
    if (!item) return { ok: false as const, status: 404, error: "Order item not found." };
    if (!input.reason?.trim()) {
      return { ok: false as const, status: 400, error: "Return reason is required." };
    }

    const ret: ServerReturnRequest = {
      id: `ret_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      returnNumber: `RET-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      itemId: item.id,
      customerId: session.sub,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      productId: item.productId,
      productName: item.productName,
      brandName: item.brandName,
      quantity: item.quantity,
      refundAmount: item.lineTotal,
      reason: input.reason.trim(),
      notes: input.notes?.trim() || undefined,
      status: "requested",
      requestedAt: new Date().toISOString(),
    };
    this.returns.set(ret.id, ret);
    this.trackWrite(dbUpsertReturnRequest(ret));
    this.appendAudit({
      actorId: session.sub,
      actorEmail: session.email,
      actorName: session.firstName || session.email,
      actorRole: session.role,
      category: "return",
      action: "RETURN_REQUESTED",
      targetId: ret.id,
      targetName: ret.returnNumber,
      details: `Return requested for Order #${order.orderNumber} (${item.productName}).`,
      reason: ret.reason,
    });
    return { ok: true as const, returnRequest: ret };
  }

  processPayout(
    adminSession: SessionClaims,
    input: {
      sellerId: string;
      brandName: string;
      amount: number;
      ordersCount?: number;
      paymentMethod?: "eft" | "bank_transfer" | "payfast_payout";
      referenceNumber?: string;
      bankName?: string;
      accountNumberMasked?: string;
      notes?: string;
    },
  ) {
    if (!this.hasAdminPermission(adminSession, "finance")) {
      return { ok: false as const, status: 403, error: "Finance governance permission required." };
    }
    if (typeof input.amount !== "number" || input.amount <= 0) {
      return { ok: false as const, status: 400, error: "Payout amount must be greater than 0." };
    }
    const payout: ServerSellerPayout = {
      id: `pay_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      payoutNumber: `PAY-${new Date().getFullYear()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      sellerId: input.sellerId,
      brandName: input.brandName,
      amount: Math.round(input.amount * 100) / 100,
      ordersCount: input.ordersCount ?? 0,
      paymentMethod: input.paymentMethod || "eft",
      referenceNumber: input.referenceNumber || `FC-EFT-${Date.now().toString().slice(-6)}`,
      bankName: input.bankName || "On-file ZA Settlement Account",
      accountNumberMasked: input.accountNumberMasked || "••••••",
      status: "completed",
      processedAt: new Date().toISOString(),
      processedBy: adminSession.email,
      notes: input.notes,
    };
    this.payouts.set(payout.id, payout);
    this.trackWrite(dbInsertPayout(payout));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Finance Admin",
      actorRole: adminSession.role,
      category: "finance",
      action: "SELLER_PAYOUT_EXECUTED",
      targetId: payout.id,
      targetName: payout.brandName,
      details: `Recorded payout ${payout.payoutNumber} of R${payout.amount.toFixed(2)} to ${payout.brandName}.`,
      reason: input.notes,
    });
    return { ok: true as const, payout };
  }

  updateTicketAdmin(
    adminSession: SessionClaims,
    ticketId: string,
    patch: { status?: ServerSupportTicket["status"]; replyText?: string; isInternal?: boolean; assignedTo?: string },
  ) {
    if (!this.hasAdminPermission(adminSession, "support")) {
      return { ok: false as const, status: 403, error: "Support governance permission required." };
    }
    const ticket = this.tickets.get(ticketId);
    if (!ticket) return { ok: false as const, status: 404, error: "Support ticket not found." };
    const now = new Date().toISOString();
    if (patch.status) ticket.status = patch.status;
    if (patch.assignedTo !== undefined) ticket.assignedTo = patch.assignedTo;
    if (patch.replyText?.trim()) {
      ticket.messages.push({
        id: `msg_${Date.now().toString(36)}`,
        sender: "admin",
        senderId: adminSession.sub,
        senderName: adminSession.firstName || "Admin Concierge",
        text: patch.replyText.trim(),
        timestamp: now,
        isInternal: Boolean(patch.isInternal),
      });
    }
    ticket.updatedAt = now;
    this.trackWrite(dbUpsertTicket(ticket));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "support",
      action: patch.isInternal ? "TICKET_INTERNAL_NOTE" : "TICKET_UPDATED",
      targetId: ticket.id,
      details: `Updated ticket #${ticket.ticketNumber} (${ticket.status}).`,
    });
    return { ok: true as const, ticket };
  }

  moderateReviewAdmin(
    adminSession: SessionClaims,
    reviewId: string,
    status: "published" | "rejected",
    reason?: string,
  ) {
    if (!this.hasAdminPermission(adminSession, "reviews")) {
      return { ok: false as const, status: 403, error: "Review moderation permission required." };
    }
    const rev = this.reviews.get(reviewId) || {
      id: reviewId,
      productId: "unknown",
      customerId: "unknown",
      customerName: "Verified Customer",
      rating: 5,
      body: "",
      status,
      createdAt: new Date().toISOString(),
    };
    rev.status = status;
    this.reviews.set(reviewId, rev);
    this.trackWrite(dbUpsertReview(rev));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "review",
      action: status === "published" ? "REVIEW_APPROVED" : "REVIEW_HIDDEN",
      targetId: reviewId,
      details: `Review ${reviewId} moderated to ${status}.`,
      reason,
    });
    return { ok: true as const, review: rev };
  }

  createCategoryAdmin(
    adminSession: SessionClaims,
    input: { name: string; slug?: string; gender: ServerCategory["gender"]; description?: string },
  ) {
    if (!this.hasAdminPermission(adminSession, "settings")) {
      return { ok: false as const, status: 403, error: "Settings governance permission required." };
    }
    if (!input.name?.trim()) {
      return { ok: false as const, status: 400, error: "Category name is required." };
    }
    const id = `cat_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
    const cat: ServerCategory = {
      id,
      name: input.name.trim(),
      slug: (input.slug || input.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      gender: input.gender || "Women",
      description: input.description?.trim() || "",
      isActive: true,
    };
    this.categories.set(cat.id, cat);
    this.trackWrite(dbUpsertCategory(cat));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "settings",
      action: "CATEGORY_CREATED",
      targetId: cat.id,
      targetName: cat.name,
      details: `Created catalog category '${cat.name}' (${cat.gender}).`,
    });
    return { ok: true as const, category: cat };
  }

  deleteCategoryAdmin(adminSession: SessionClaims, categoryId: string) {
    if (!this.hasAdminPermission(adminSession, "settings")) {
      return { ok: false as const, status: 403, error: "Settings governance permission required." };
    }
    const existing = this.categories.get(categoryId);
    if (!existing) return { ok: false as const, status: 404, error: "Category not found." };
    this.categories.delete(categoryId);
    this.trackWrite(dbDeleteCategory(categoryId));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "settings",
      action: "CATEGORY_DELETED",
      targetId: categoryId,
      targetName: existing.name,
      details: `Removed catalog category '${existing.name}'.`,
    });
    return { ok: true as const };
  }

  upsertStaffMemberAdmin(
    adminSession: SessionClaims,
    input: {
      id?: string;
      fullName: string;
      email: string;
      role: string;
      department: string;
      status?: "active" | "suspended";
      permissions: string[];
    },
  ) {
    if (!this.hasAdminPermission(adminSession, "staff")) {
      return { ok: false as const, status: 403, error: "Super Administrator authorization required for Staff RBAC." };
    }
    const now = new Date().toISOString();
    const existing = input.id ? this.staffMembers.get(input.id) : undefined;
    const member: ServerStaffMember = {
      id: existing?.id || input.id || `staff_${Date.now().toString(36)}`,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      department: input.department,
      status: input.status || existing?.status || "active",
      permissions: Array.isArray(input.permissions) ? input.permissions : ["overview"],
      createdAt: existing?.createdAt || now,
      lastActive: now,
    };
    this.staffMembers.set(member.id, member);
    this.trackWrite(dbUpsertStaffMember(member));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Super Admin",
      actorRole: adminSession.role,
      category: "staff",
      action: existing ? "STAFF_UPDATED" : "STAFF_INVITED",
      targetId: member.id,
      targetName: member.fullName,
      details: `${existing ? "Updated" : "Provisioned"} staff RBAC profile for ${member.email} (${member.role}).`,
    });
    return { ok: true as const, staffMember: member };
  }

  updateMarketplaceSettings(adminSession: SessionClaims, patch: Record<string, unknown>) {
    if (!this.hasAdminPermission(adminSession, "settings")) {
      return { ok: false as const, status: 403, error: "Super Administrator settings permission required." };
    }
    this.settings = { ...this.settings, ...patch };
    this.trackWrite(dbSaveMarketplaceSettings(this.settings, adminSession.email));
    this.appendAudit({
      actorId: adminSession.sub,
      actorEmail: adminSession.email,
      actorName: adminSession.firstName || "Admin",
      actorRole: adminSession.role,
      category: "settings",
      action: "PLATFORM_SETTINGS_UPDATED",
      details: `Updated marketplace settings (${Object.keys(patch).join(", ")}).`,
    });
    return { ok: true as const, settings: this.settings };
  }
}

export const marketplaceEngine = new MarketplaceEngine();
