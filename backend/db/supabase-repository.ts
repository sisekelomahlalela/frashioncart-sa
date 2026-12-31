import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ModerationStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServerAuditLog,
  ServerCategory,
  ServerDirectThread,
  ServerEmailLog,
  ServerOrder,
  ServerOrderItem,
  ServerProduct,
  ServerReturnRequest,
  ServerReview,
  ServerSellerApplication,
  ServerSellerPayout,
  ServerStaffMember,
  ServerSupportTicket,
  ServerUser,
} from "../../frontend/src/server/marketplace-engine";
import type { SessionRole } from "../auth/session";

export class DatabaseUnavailableError extends Error {
  readonly status = 503;
  readonly code = "DB_UNAVAILABLE";
  constructor(message: string) {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

/**
 * Returns true when durable PostgreSQL persistence is mandatory (Vercel Preview/Production,
 * REQUIRE_PERSISTENT_DB=true, or production runtime without ALLOW_MEMORY_STORE=true).
 */
export function isStrictPersistentDbRequired(): boolean {
  if (process.env.REQUIRE_PERSISTENT_DB === "true") return true;
  if (process.env.ALLOW_MEMORY_STORE === "true") return false;
  if (process.env.VERCEL === "1" || process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview") {
    return true;
  }
  return process.env.NODE_ENV === "production";
}

let serviceClient: SupabaseClient | null = null;
let cachedConfigKey = "";

export function getServerDatabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceRoleKey || !url.startsWith("https://") || url.includes("your-project-id")) {
    return null;
  }
  return { url, serviceRoleKey };
}

export function isServerDatabaseConfigured(): boolean {
  return getServerDatabaseConfig() !== null;
}

export function getServiceSupabase(): SupabaseClient | null {
  const cfg = getServerDatabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.serviceRoleKey}`;
  if (!serviceClient || cachedConfigKey !== key) {
    serviceClient = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = key;
  }
  return serviceClient;
}

function mapProfileRowToServerUser(row: Record<string, unknown>): ServerUser {
  const firstName = String(row.first_name || "");
  const lastName = String(row.last_name || "");
  return {
    id: String(row.id),
    email: String(row.email).toLowerCase(),
    emailVerified: Boolean(row.email_verified),
    role: ((row.role as SessionRole) || "customer"),
    firstName,
    lastName,
    fullName: String(row.full_name || `${firstName} ${lastName}`.trim()),
    phone: (row.phone as string | null) ?? null,
    isActive: row.is_active !== false,
    passwordHash: String(row.password_hash || ""),
    brandName: (row.brand_name as string | null) ?? null,
    brandSlug: (row.brand_slug as string | null) ?? null,
    sellerStatus: (row.seller_status as ServerUser["sellerStatus"]) ?? null,
    bankDetails: (row.bank_details as ServerUser["bankDetails"]) ?? null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> {
  const sb = getServiceSupabase();
  if (!sb) {
    return {
      configured: false,
      connected: false,
      error: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.",
    };
  }
  try {
    const { error } = await sb.from("profiles").select("id").limit(1);
    if (error) {
      return { configured: true, connected: false, error: error.message };
    }
    return { configured: true, connected: true };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : "Database ping failed.",
    };
  }
}

export type HydratedMarketplaceState = {
  users: ServerUser[];
  products: ServerProduct[];
  orders: ServerOrder[];
  tickets: ServerSupportTicket[];
  threads: ServerDirectThread[];
  returns: ServerReturnRequest[];
  reviews: ServerReview[];
  payouts: ServerSellerPayout[];
  auditLogs: ServerAuditLog[];
  sellerApplications: ServerSellerApplication[];
  categories: ServerCategory[];
  staffMembers: ServerStaffMember[];
  emailLogs: ServerEmailLog[];
  settings: Record<string, unknown> | null;
};

export async function loadFullMarketplaceState(): Promise<{
  ok: true;
  state: HydratedMarketplaceState;
} | {
  ok: false;
  error: string;
}> {
  const sb = getServiceSupabase();
  if (!sb) {
    return {
      ok: false,
      error: "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.",
    };
  }

  try {
    const [
      profilesRes,
      productsRes,
      ordersRes,
      orderItemsRes,
      ticketsRes,
      threadsRes,
      messagesRes,
      returnsRes,
      reviewsRes,
      payoutsRes,
      auditRes,
      settingsRes,
      sellerAppsRes,
      categoriesRes,
      staffRes,
      emailLogsRes,
    ] = await Promise.all([
      sb.from("profiles").select("*"),
      sb.from("products").select("*"),
      sb.from("orders").select("*").order("placed_at", { ascending: false }),
      sb.from("order_items").select("*"),
      sb.from("support_tickets").select("*").order("created_at", { ascending: false }),
      sb.from("direct_threads").select("*").order("updated_at", { ascending: false }),
      sb.from("direct_messages").select("*").order("created_at", { ascending: true }),
      sb.from("return_requests").select("*").order("requested_at", { ascending: false }),
      sb.from("product_reviews").select("*").order("created_at", { ascending: false }),
      sb.from("seller_payouts").select("*").order("processed_at", { ascending: false }),
      sb.from("admin_audit_logs").select("*").order("timestamp", { ascending: false }).limit(250),
      sb.from("marketplace_settings").select("*").eq("id", "default").maybeSingle(),
      sb.from("seller_applications").select("*").order("updated_at", { ascending: false }),
      sb.from("categories").select("*").order("created_at", { ascending: true }),
      sb.from("staff_members").select("*").order("created_at", { ascending: true }),
      sb.from("email_logs").select("*").order("created_at", { ascending: false }).limit(250),
    ]);

    if (profilesRes.error) {
      console.warn("[DB] Failed to hydrate profiles:", profilesRes.error.message);
      return { ok: false, error: profilesRes.error.message };
    }

    const users: ServerUser[] = (profilesRes.data || []).map((row) =>
      mapProfileRowToServerUser(row as Record<string, unknown>),
    );

    const products: ServerProduct[] = (productsRes.data || []).map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand,
      brandSlug: row.brand_slug,
      price: Number(row.price),
      salePriceOverride: row.sale_price_override != null ? Number(row.sale_price_override) : undefined,
      discountPct: row.discount_pct != null ? Number(row.discount_pct) : undefined,
      category: row.category,
      categories: Array.isArray(row.categories) ? row.categories : [row.category],
      gender: (row.gender as ServerProduct["gender"]) || "Unisex",
      sizes: Array.isArray(row.sizes) ? row.sizes : [],
      colors: Array.isArray(row.colors) ? row.colors : [],
      image: row.image,
      stock: Number(row.stock),
      description: row.description,
      ownerId: row.owner_id,
      moderationStatus: (row.moderation_status as ModerationStatus) || "published",
      moderationReason: row.moderation_reason ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const itemsByOrder = new Map<string, ServerOrderItem[]>();
    for (const item of orderItemsRes.data || []) {
      const list = itemsByOrder.get(item.order_id) || [];
      list.push({
        id: item.id,
        orderId: item.order_id,
        sellerId: item.seller_id,
        brandName: item.brand_name,
        brandSlug: item.brand_slug,
        productId: item.product_id,
        productName: item.product_name,
        productImage: item.product_image,
        size: item.size ?? undefined,
        color: item.color ?? undefined,
        unitPrice: Number(item.unit_price),
        quantity: Number(item.quantity),
        lineTotal: Number(item.line_total),
        commissionRate: Number(item.commission_rate),
        commissionAmount: Number(item.commission_amount),
        sellerEarning: Number(item.seller_earning),
        status: (item.status as OrderStatus) || "pending",
        carrier: item.carrier ?? undefined,
        trackingNumber: item.tracking_number ?? undefined,
        shippedAt: item.shipped_at ?? undefined,
        deliveredAt: item.delivered_at ?? undefined,
      });
      itemsByOrder.set(item.order_id, list);
    }

    const orders: ServerOrder[] = (ordersRes.data || []).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerId: o.customer_id,
      customerName: o.customer_name,
      customerEmail: o.customer_email,
      shippingAddress: (o.shipping_address as ServerOrder["shippingAddress"]) || {
        fullName: o.customer_name,
        street: "",
        city: "",
        province: "",
        postalCode: "",
        phone: "",
      },
      paymentMethod: (o.payment_method as PaymentMethod) || "payfast",
      paymentStatus: (o.payment_status as PaymentStatus) || "pending",
      status: (o.status as OrderStatus) || "pending",
      subtotal: Number(o.subtotal),
      shippingFee: Number(o.shipping_fee),
      discountAmount: Number(o.discount_amount),
      totalAmount: Number(o.total_amount),
      couponCode: o.coupon_code ?? undefined,
      notes: o.notes ?? undefined,
      placedAt: o.placed_at,
      items: itemsByOrder.get(o.id) || [],
      inventoryDeducted: o.status !== "cancelled" && o.payment_status !== "failed",
    }));

    const tickets: ServerSupportTicket[] = (ticketsRes.data || []).map((t) => ({
      id: t.id,
      ticketNumber: t.ticket_number,
      customerId: t.customer_id,
      customerName: t.customer_name,
      customerEmail: t.customer_email,
      subject: t.subject,
      category: (t.category as ServerSupportTicket["category"]) || "general",
      priority: (t.priority as ServerSupportTicket["priority"]) || "medium",
      status: (t.status as ServerSupportTicket["status"]) || "open",
      assignedTo: t.assigned_to ?? undefined,
      orderNumber: t.order_number ?? undefined,
      messages: Array.isArray(t.messages) ? t.messages : [],
      createdAt: t.created_at,
      updatedAt: t.updated_at,
    }));

    const msgsByThread = new Map<string, ServerDirectThread["messages"]>();
    for (const m of messagesRes.data || []) {
      const list = msgsByThread.get(m.thread_id) || [];
      list.push({
        id: m.id,
        senderRole: m.sender_role,
        senderId: m.sender_id,
        senderName: m.sender_name,
        text: m.text,
        timestamp: m.created_at,
        readByCustomer: Boolean(m.read_by_customer),
        readBySeller: Boolean(m.read_by_seller),
      });
      msgsByThread.set(m.thread_id, list);
    }

    const threads: ServerDirectThread[] = (threadsRes.data || []).map((th) => ({
      id: th.id,
      customerId: th.customer_id,
      customerName: th.customer_name,
      sellerId: th.seller_id,
      sellerBrandName: th.seller_brand_name,
      productId: th.product_id ?? undefined,
      productName: th.product_name ?? undefined,
      orderNumber: th.order_number ?? undefined,
      messages: msgsByThread.get(th.id) || [],
      createdAt: th.created_at,
      updatedAt: th.updated_at,
    }));

    const returns: ServerReturnRequest[] = (returnsRes.data || []).map((r) => ({
      id: r.id,
      orderId: r.order_id,
      orderNumber: r.order_number,
      customerId: r.customer_id,
      customerName: r.customer_name || "",
      customerEmail: r.customer_email || "",
      itemId: r.item_id || r.product_id,
      productId: r.product_id,
      productName: r.product_name,
      brandName: r.brand_name,
      quantity: Number(r.quantity || 1),
      refundAmount: Number(r.refund_amount),
      reason: r.reason,
      status: (r.status === "declined" ? "rejected" : r.status) as ServerReturnRequest["status"],
      rejectionReason: r.rejection_reason ?? undefined,
      adminNotes: r.admin_notes ?? r.notes ?? undefined,
      requestedAt: r.requested_at,
      resolvedAt: r.resolved_at ?? undefined,
      resolvedBy: r.resolved_by ?? undefined,
    }));

    const reviews: ServerReview[] = (reviewsRes.data || []).map((rev) => ({
      id: rev.id,
      productId: rev.product_id,
      customerId: rev.customer_id,
      customerName: rev.customer_name,
      rating: Number(rev.rating),
      title: rev.title ?? undefined,
      body: rev.body ?? "",
      status: (rev.status as ServerReview["status"]) || "published",
      createdAt: rev.created_at,
    }));

    const payouts: ServerSellerPayout[] = (payoutsRes.data || []).map((p) => ({
      id: p.id,
      payoutNumber: p.payout_number,
      sellerId: p.seller_id,
      brandName: p.brand_name,
      amount: Number(p.amount),
      ordersCount: Number(p.orders_count),
      paymentMethod: p.payment_method as ServerSellerPayout["paymentMethod"],
      referenceNumber: p.reference_number,
      bankName: p.bank_name,
      accountNumberMasked: p.account_number_masked,
      status: p.status as ServerSellerPayout["status"],
      processedAt: p.processed_at,
      processedBy: p.processed_by,
      notes: p.notes ?? undefined,
    }));

    const auditLogs: ServerAuditLog[] = (auditRes.data || []).map((a) => ({
      id: a.id,
      timestamp: a.timestamp,
      actorId: a.actor_id,
      actorEmail: a.actor_email,
      actorName: a.actor_name,
      actorRole: (a.actor_role as SessionRole) || "admin",
      category: a.category,
      action: a.action,
      targetId: a.target_id ?? undefined,
      targetName: a.target_name ?? undefined,
      details: a.details,
      reason: a.reason ?? undefined,
    }));

    const sellerApplications: ServerSellerApplication[] = (sellerAppsRes.data || []).map((a) => ({
      id: a.id,
      userId: a.user_id,
      applicationNumber: a.application_number,
      status: a.status as ServerSellerApplication["status"],
      sellerType: a.seller_type || "individual",
      country: a.country || "South Africa",
      personalDetails: (a.personal_details as Record<string, unknown>) || {},
      businessDetails: (a.business_details as Record<string, unknown>) || {},
      storeDetails: (a.store_details as Record<string, unknown>) || {},
      actionRequiredReason: a.action_required_reason ?? undefined,
      rejectionReason: a.rejection_reason ?? undefined,
      submittedAt: a.submitted_at ?? undefined,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    }));

    const categories: ServerCategory[] = (categoriesRes.data || []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      gender: (c.gender as ServerCategory["gender"]) || "Women",
      description: c.description || "",
      isActive: c.is_active !== false,
    }));

    const staffMembers: ServerStaffMember[] = (staffRes.data || []).map((s) => ({
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      role: s.role,
      department: s.department,
      status: (s.status as ServerStaffMember["status"]) || "active",
      permissions: Array.isArray(s.permissions) ? s.permissions : ["overview"],
      createdAt: s.created_at,
      lastActive: s.last_active,
    }));

    const emailLogs: ServerEmailLog[] = (emailLogsRes.data || []).map((e) => ({
      id: e.id,
      provider: e.provider,
      providerMessageId: e.provider_message_id ?? undefined,
      to: e.to_email,
      toName: e.to_name ?? undefined,
      from: e.from_email,
      replyTo: e.reply_to,
      subject: e.subject,
      html: e.html,
      templateId: e.template_id ?? undefined,
      templateName: e.template_name ?? undefined,
      category: e.category || "custom",
      status: e.status || "requested",
      failureReason: e.failure_reason ?? undefined,
      idempotencyKey: e.idempotency_key ?? undefined,
      isTest: Boolean(e.is_test),
      events: Array.isArray(e.events) ? e.events : [],
      createdAt: e.created_at,
      deliveredAt: e.delivered_at ?? undefined,
    }));

    return {
      ok: true,
      state: {
        users,
        products,
        orders,
        tickets,
        threads,
        returns,
        reviews,
        payouts,
        auditLogs,
        sellerApplications,
        categories,
        staffMembers,
        emailLogs,
        settings: (settingsRes.data?.settings as Record<string, unknown>) || null,
      },
    };
  } catch (err) {
    console.warn("[DB] Exception during marketplace hydration:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Database hydration failed.",
    };
  }
}

export async function dbFetchUserProfile(
  id: string,
  email: string,
  emailVerified: boolean,
): Promise<ServerUser | null> {
  const sb = getServiceSupabase();
  if (!sb) return null;
  const cleanEmail = email.trim().toLowerCase();
  const byId = await sb.from("profiles").select("*").eq("id", id).maybeSingle();
  if (byId.data) return mapProfileRowToServerUser(byId.data as Record<string, unknown>);
  if (!emailVerified || !cleanEmail) return null;
  const byEmail = await sb.from("profiles").select("*").eq("email", cleanEmail).maybeSingle();
  if (byEmail.data) return mapProfileRowToServerUser(byEmail.data as Record<string, unknown>);
  return null;
}

export async function dbUpsertUser(user: ServerUser): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      email_verified: Boolean(user.emailVerified),
      role: user.role,
      first_name: user.firstName,
      last_name: user.lastName,
      full_name: user.fullName,
      phone: user.phone,
      is_active: user.isActive,
      password_hash: user.passwordHash,
      brand_name: user.brandName ?? null,
      brand_slug: user.brandSlug ?? null,
      store_name: user.brandName ?? null,
      seller_status: user.sellerStatus ?? null,
      brand_status:
        user.sellerStatus === "approved" ||
        user.sellerStatus === "rejected" ||
        user.sellerStatus === "suspended" ||
        user.sellerStatus === "under_review" ||
        user.sellerStatus === "pending"
          ? user.sellerStatus
          : null,
      ...(user.role === "customer" && !user.sellerStatus && !user.brandName
        ? {
            brand_public_id: null,
            brand_location: null,
            brand_tagline: null,
            seller_profile_id: null,
            seller_application_id: null,
            seller_application_status: null,
            pending_seller_onboarding: false,
          }
        : {}),
      bank_details: user.bankDetails ?? null,
      created_at: user.createdAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) console.warn("[DB] dbUpsertUser error:", error.message);
  return !error;
}

export async function dbUpsertProduct(p: ServerProduct): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("products").upsert(
    {
      id: p.id,
      name: p.name,
      brand: p.brand,
      brand_slug: p.brandSlug,
      price: p.price,
      sale_price_override: p.salePriceOverride ?? null,
      category: p.category,
      categories: p.categories || [p.category],
      gender: p.gender,
      sizes: p.sizes,
      colors: p.colors,
      image: p.image,
      images: [p.image],
      stock: p.stock,
      description: p.description,
      owner_id: p.ownerId,
      status: p.stock === 0 ? "out_of_stock" : "active",
      moderation_status: p.moderationStatus,
      moderation_reason: p.moderationReason ?? null,
      discount_pct: p.discountPct ?? 0,
      created_at: p.createdAt,
      updated_at: p.updatedAt,
    },
    { onConflict: "id" },
  );
  if (error) console.warn("[DB] dbUpsertProduct error:", error.message);
  return !error;
}

export async function dbDeleteProduct(productId: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("products").delete().eq("id", productId);
  return !error;
}

export async function dbDecrementProductStockAtomic(productId: string, qty: number): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return true; // local in-memory mode handles lock directly
  const { data, error } = await sb.rpc("decrement_product_stock_atomic", {
    p_product_id: productId,
    p_qty: qty,
  });
  if (error) {
    console.warn("[DB] decrement_product_stock_atomic failed:", error.message);
    return false;
  }
  return Boolean(data);
}

export async function dbIncrementProductStockAtomic(productId: string, qty: number): Promise<void> {
  const sb = getServiceSupabase();
  if (!sb) return;
  await sb.rpc("increment_product_stock_atomic", {
    p_product_id: productId,
    p_qty: qty,
  });
}

export async function dbInsertOrderAndItems(order: ServerOrder): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error: oErr } = await sb.from("orders").insert({
    id: order.id,
    order_number: order.orderNumber,
    customer_id: order.customerId,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    shipping_address: order.shippingAddress,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    status: order.status,
    subtotal: order.subtotal,
    shipping_fee: order.shippingFee,
    discount_amount: order.discountAmount,
    total_amount: order.totalAmount,
    coupon_code: order.couponCode ?? null,
    notes: order.notes ?? null,
    placed_at: order.placedAt,
  });
  if (oErr) {
    console.warn("[DB] dbInsertOrder error:", oErr.message);
    return false;
  }
  if (order.items.length > 0) {
    const { error: iErr } = await sb.from("order_items").insert(
      order.items.map((item) => ({
        id: item.id,
        order_id: order.id,
        seller_id: item.sellerId,
        brand_name: item.brandName,
        brand_slug: item.brandSlug,
        product_id: item.productId,
        product_name: item.productName,
        product_image: item.productImage,
        size: item.size ?? null,
        color: item.color ?? null,
        unit_price: item.unitPrice,
        quantity: item.quantity,
        line_total: item.lineTotal,
        commission_rate: item.commissionRate,
        commission_amount: item.commissionAmount,
        seller_earning: item.sellerEarning,
        status: item.status,
        carrier: item.carrier ?? null,
        tracking_number: item.trackingNumber ?? null,
      })),
    );
    if (iErr) {
      console.warn("[DB] dbInsertOrderItems error:", iErr.message);
      return false;
    }
  }
  return true;
}

export async function dbUpdateOrderAndItems(order: ServerOrder): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb
    .from("orders")
    .update({
      customer_name: order.customerName,
      customer_email: order.customerEmail,
      shipping_address: order.shippingAddress,
      payment_status: order.paymentStatus,
      status: order.status,
      notes: order.notes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id);
  for (const item of order.items) {
    await sb
      .from("order_items")
      .update({
        status: item.status,
        carrier: item.carrier ?? null,
        tracking_number: item.trackingNumber ?? null,
        shipped_at: item.shippedAt ?? null,
        delivered_at: item.deliveredAt ?? null,
      })
      .eq("id", item.id);
  }
  return !error;
}

export async function dbInsertPaymentTransactionIfNew(input: {
  orderId: string;
  provider: "payfast" | "yoco" | "cod" | "eft" | "card";
  providerPaymentId: string;
  eventType?: string;
  amount: number;
  status: string;
  rawPayload?: Record<string, unknown>;
}): Promise<{ inserted: boolean; duplicate: boolean }> {
  const sb = getServiceSupabase();
  if (!sb) return { inserted: true, duplicate: false };
  const { error } = await sb.from("payment_transactions").insert({
    id: `ptx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    order_id: input.orderId,
    provider: input.provider,
    provider_payment_id: input.providerPaymentId,
    event_type: input.eventType ?? null,
    amount: input.amount,
    status: input.status,
    raw_payload: input.rawPayload || {},
  });
  if (error) {
    // Postgres unique violation code 23505 -> idempotent duplicate webhook
    if (error.code === "23505" || error.message.toLowerCase().includes("duplicate")) {
      return { inserted: false, duplicate: true };
    }
    console.warn("[DB] dbInsertPaymentTransaction error:", error.message);
    return { inserted: false, duplicate: false };
  }
  return { inserted: true, duplicate: false };
}

export async function dbUpsertTicket(ticket: ServerSupportTicket): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("support_tickets").upsert(
    {
      id: ticket.id,
      ticket_number: ticket.ticketNumber,
      customer_id: ticket.customerId,
      customer_name: ticket.customerName,
      customer_email: ticket.customerEmail,
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      assigned_to: ticket.assignedTo ?? null,
      order_number: ticket.orderNumber ?? null,
      messages: ticket.messages,
      created_at: ticket.createdAt,
      updated_at: ticket.updatedAt,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbUpsertDirectThread(thread: ServerDirectThread): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("direct_threads").upsert(
    {
      id: thread.id,
      customer_id: thread.customerId,
      customer_name: thread.customerName,
      seller_id: thread.sellerId,
      seller_brand_name: thread.sellerBrandName,
      product_id: thread.productId ?? null,
      product_name: thread.productName ?? null,
      order_number: thread.orderNumber ?? null,
      created_at: thread.createdAt,
      updated_at: thread.updatedAt,
    },
    { onConflict: "id" },
  );
  if (error) return false;
  if (thread.messages.length > 0) {
    const latest = thread.messages[thread.messages.length - 1];
    await sb.from("direct_messages").upsert(
      {
        id: latest.id,
        thread_id: thread.id,
        sender_role: latest.senderRole,
        sender_id: latest.senderId,
        sender_name: latest.senderName,
        text: latest.text,
        read_by_customer: Boolean(latest.readByCustomer),
        read_by_seller: Boolean(latest.readBySeller),
        created_at: latest.timestamp,
      },
      { onConflict: "id" },
    );
  }
  return true;
}

export async function dbUpsertReturnRequest(ret: ServerReturnRequest): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("return_requests").upsert(
    {
      id: ret.id,
      return_number: `RET-${ret.id.slice(-6).toUpperCase()}`,
      order_id: ret.orderId,
      order_number: ret.orderNumber,
      customer_id: ret.customerId,
      customer_name: ret.customerName,
      customer_email: ret.customerEmail,
      item_id: ret.itemId,
      product_id: ret.productId,
      product_name: ret.productName,
      product_image: "",
      brand_name: ret.brandName,
      quantity: ret.quantity,
      reason: ret.reason,
      admin_notes: ret.adminNotes ?? null,
      rejection_reason: ret.rejectionReason ?? null,
      status: ret.status,
      refund_amount: ret.refundAmount,
      requested_at: ret.requestedAt,
      resolved_at: ret.resolvedAt ?? null,
      resolved_by: ret.resolvedBy ?? null,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbUpsertReview(rev: ServerReview): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("product_reviews").upsert(
    {
      id: rev.id,
      product_id: rev.productId,
      customer_id: rev.customerId,
      customer_name: rev.customerName,
      rating: rev.rating,
      title: rev.title ?? null,
      body: rev.body,
      verified_purchase: true,
      status: rev.status,
      created_at: rev.createdAt,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbInsertPayout(payout: ServerSellerPayout): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("seller_payouts").upsert(
    {
      id: payout.id,
      payout_number: payout.payoutNumber,
      seller_id: payout.sellerId,
      brand_name: payout.brandName,
      amount: payout.amount,
      orders_count: payout.ordersCount,
      payment_method: payout.paymentMethod,
      reference_number: payout.referenceNumber,
      bank_name: payout.bankName,
      account_number_masked: payout.accountNumberMasked,
      status: payout.status,
      processed_at: payout.processedAt,
      processed_by: payout.processedBy,
      notes: payout.notes ?? null,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbAppendAuditLog(entry: ServerAuditLog): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("admin_audit_logs").insert({
    id: entry.id,
    timestamp: entry.timestamp,
    actor_id: entry.actorId,
    actor_email: entry.actorEmail,
    actor_name: entry.actorName,
    actor_role: entry.actorRole,
    category: entry.category,
    action: entry.action,
    target_id: entry.targetId ?? null,
    target_name: entry.targetName ?? null,
    details: entry.details,
    reason: entry.reason ?? null,
  });
  return !error;
}

export async function dbSaveMarketplaceSettings(
  settings: Record<string, unknown>,
  updatedBy: string,
): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("marketplace_settings").upsert(
    {
      id: "default",
      settings,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbRevokeSessionJti(jti: string, expUnix: number): Promise<void> {
  const sb = getServiceSupabase();
  if (!sb) return;
  await sb.from("revoked_sessions").upsert(
    {
      token_jti: jti,
      expires_at: new Date(expUnix * 1000).toISOString(),
    },
    { onConflict: "token_jti" },
  );
}

export async function dbIsSessionJtiRevoked(jti: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { data } = await sb
    .from("revoked_sessions")
    .select("token_jti")
    .eq("token_jti", jti)
    .maybeSingle();
  return Boolean(data);
}

export async function dbUpsertEmailLog(log: ServerEmailLog): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("email_logs").upsert(
    {
      id: log.id,
      provider: log.provider,
      provider_message_id: log.providerMessageId ?? null,
      to_email: log.to,
      to_name: log.toName ?? null,
      from_email: log.from,
      reply_to: log.replyTo,
      subject: log.subject,
      html: log.html,
      template_id: log.templateId ?? null,
      template_name: log.templateName ?? null,
      category: log.category,
      status: log.status,
      failure_reason: log.failureReason ?? null,
      idempotency_key: log.idempotencyKey ?? null,
      is_test: Boolean(log.isTest),
      events: log.events,
      created_at: log.createdAt,
      delivered_at: log.deliveredAt ?? null,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbHasEmailIdempotencyKey(key: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { data } = await sb
    .from("email_logs")
    .select("id")
    .eq("idempotency_key", key)
    .maybeSingle();
  return Boolean(data);
}

export async function dbUpsertSellerApplication(app: ServerSellerApplication): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("seller_applications").upsert(
    {
      id: app.id,
      user_id: app.userId,
      application_number: app.applicationNumber,
      status: app.status,
      seller_type: app.sellerType,
      country: app.country,
      personal_details: app.personalDetails,
      business_details: app.businessDetails,
      store_details: app.storeDetails,
      action_required_reason: app.actionRequiredReason ?? null,
      rejection_reason: app.rejectionReason ?? null,
      submitted_at: app.submittedAt ?? null,
      created_at: app.createdAt,
      updated_at: app.updatedAt,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbDeleteSellerApplication(appId: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("seller_applications").delete().eq("id", appId);
  if (error) console.warn("[DB] dbDeleteSellerApplication error:", error.message);
  return !error;
}

export async function dbUpsertCategory(cat: ServerCategory): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("categories").upsert(
    {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      gender: cat.gender,
      description: cat.description,
      is_active: cat.isActive,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbDeleteCategory(categoryId: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("categories").delete().eq("id", categoryId);
  return !error;
}

export async function dbUpsertStaffMember(member: ServerStaffMember): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("staff_members").upsert(
    {
      id: member.id,
      full_name: member.fullName,
      email: member.email,
      role: member.role,
      department: member.department,
      status: member.status,
      permissions: member.permissions,
      created_at: member.createdAt,
      last_active: member.lastActive,
    },
    { onConflict: "id" },
  );
  return !error;
}

export async function dbUpsertPasswordResetToken(
  token: string,
  userId: string,
  email: string,
  expiresAtIso: string,
): Promise<boolean> {
  const sb = getServiceSupabase();
  if (!sb) return false;
  const { error } = await sb.from("password_reset_tokens").upsert(
    {
      token,
      user_id: userId,
      email,
      expires_at: expiresAtIso,
    },
    { onConflict: "token" },
  );
  return !error;
}

export async function dbConsumePasswordResetToken(
  token: string,
): Promise<{ userId: string; email: string; expiresAt: string } | null> {
  const sb = getServiceSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("password_reset_tokens")
    .select("user_id, email, expires_at")
    .eq("token", token)
    .maybeSingle();
  if (!data) return null;
  await sb.from("password_reset_tokens").delete().eq("token", token);
  return {
    userId: data.user_id,
    email: data.email,
    expiresAt: data.expires_at,
  };
}
