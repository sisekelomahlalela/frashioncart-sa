import { getSupabase, isSupabaseConfigured } from "./client";
import type { Database } from "./types";
import type { Product } from "@/lib/mock-data";
import type { Order, OrderItem, OrderStatus, PaymentStatus } from "@/lib/orders-store";
import type { User, Role } from "@/lib/auth-store";
import type { ReturnRequest } from "@/routes/account/returns";
import type { CustomerReviewItem } from "@/routes/account/reviews";
import type { AdminSellerApplication } from "@/lib/seller-applications";
import type { AdminAuditLog } from "@/lib/admin-store";

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCTS SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteProducts(): Promise<Product[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb
      .from("products")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("[Supabase] Failed to fetch remote products:", error.message);
      return null;
    }

    if (!data) return [];

    return data.map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand,
      brandSlug: row.brand_slug,
      price: row.price,
      salePriceOverride: row.sale_price_override ?? undefined,
      category: row.category,
      categories: row.categories ?? undefined,
      gender: row.gender as any,
      sizes: row.sizes,
      colors: Array.isArray(row.colors) ? (row.colors as any) : [],
      tags: row.tags ?? undefined,
      image: row.image,
      images: row.images ?? undefined,
      stock: row.stock,
      description: row.description,
      ownerId: row.owner_id,
      isNew: row.is_new,
      trending: row.trending,
      rating: row.rating ?? 5.0,
      discountPct: row.discount_pct ?? undefined,
      createdAt: row.created_at,
    }));
  } catch (err) {
    console.warn("[Supabase] Network error fetching products:", err);
    return null;
  }
}

export async function insertRemoteProduct(product: Product & { ownerId: string }): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb.from("products").insert({
      id: product.id,
      name: product.name,
      brand: product.brand,
      brand_slug: product.brandSlug,
      price: product.price,
      sale_price_override: product.salePriceOverride ?? null,
      category: product.category,
      categories: product.categories ?? null,
      gender: product.gender,
      sizes: product.sizes,
      colors: product.colors,
      tags: product.tags ?? null,
      image: product.image,
      images: product.images ?? null,
      stock: product.stock,
      description: product.description,
      owner_id: product.ownerId,
      status: "active",
      is_new: Boolean(product.isNew),
      trending: Boolean(product.trending),
      rating: product.rating ?? 5.0,
      discount_pct: product.discountPct ?? null,
      created_at: product.createdAt || new Date().toISOString(),
    });

    if (error) {
      console.error("[Supabase] Failed to insert product:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[Supabase] Insert product exception:", err);
    return false;
  }
}

export async function updateRemoteProduct(
  productId: string,
  patch: Partial<Product> & { status?: "active" | "draft" | "archived" | "out_of_stock" }
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const dbPatch: Database["public"]["Tables"]["products"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.price !== undefined) dbPatch.price = patch.price;
    if (patch.stock !== undefined) dbPatch.stock = Math.max(0, patch.stock);
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.category !== undefined) dbPatch.category = patch.category;
    if (patch.categories !== undefined) dbPatch.categories = patch.categories;
    if (patch.sizes !== undefined) dbPatch.sizes = patch.sizes;
    if (patch.colors !== undefined) dbPatch.colors = patch.colors as any;
    if (patch.discountPct !== undefined) dbPatch.discount_pct = patch.discountPct ?? 0;
    if (patch.image !== undefined) dbPatch.image = patch.image;
    if (patch.status !== undefined) dbPatch.status = patch.status;

    const { error } = await sb.from("products").update(dbPatch).eq("id", productId);
    return !error;
  } catch {
    return false;
  }
}

export async function updateRemoteProductStock(productId: string, newStock: number): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb
      .from("products")
      .update({ stock: Math.max(0, newStock), updated_at: new Date().toISOString() })
      .eq("id", productId);

    return !error;
  } catch {
    return false;
  }
}

export async function deleteRemoteProduct(productId: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    // 1. Archive status (valid CHECK constraint value) to immediately omit from active queries
    await sb
      .from("products")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", productId);

    // 2. Hard-delete row to completely remove record from database
    const { error } = await sb.from("products").delete().eq("id", productId);
    if (error) {
      console.warn("[Supabase] Archived product (hard-delete restricted):", error.message);
    }
    return true;
  } catch (err) {
    console.error("[Supabase] Delete product exception:", err);
    return false;
  }
}

export async function deleteRemoteProductsByBrand(brandName: string, ownerId?: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const cleanBrand = brandName.trim();
    if (ownerId) {
      await sb
        .from("products")
        .update({ status: "archived", updated_at: new Date().toISOString() })
        .eq("owner_id", ownerId);
      await sb.from("products").delete().eq("owner_id", ownerId);
    }
    if (cleanBrand) {
      await sb
        .from("products")
        .update({ status: "archived", updated_at: new Date().toISOString() })
        .ilike("brand", cleanBrand);
      await sb.from("products").delete().ilike("brand", cleanBrand);
    }
    return true;
  } catch (err) {
    console.error("[Supabase] Delete products by brand exception:", err);
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ORDERS SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteOrders(): Promise<Order[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data: ordersData, error: ordersErr } = await sb
      .from("orders")
      .select("*")
      .order("placed_at", { ascending: false });

    if (ordersErr || !ordersData) {
      console.warn("[Supabase] Failed to fetch orders:", ordersErr?.message);
      return null;
    }

    const { data: itemsData, error: itemsErr } = await sb
      .from("order_items")
      .select("*");

    if (itemsErr || !itemsData) {
      console.warn("[Supabase] Failed to fetch order items:", itemsErr?.message);
      return null;
    }

    const itemsByOrder = new Map<string, OrderItem[]>();
    for (const item of itemsData) {
      const existing = itemsByOrder.get(item.order_id) || [];
      existing.push({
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
        unitPrice: item.unit_price,
        quantity: item.quantity,
        lineTotal: item.line_total,
        commissionRate: item.commission_rate,
        commissionAmount: item.commission_amount,
        sellerEarning: item.seller_earning,
        status: item.status as OrderStatus,
        carrier: item.carrier ?? undefined,
        trackingNumber: item.tracking_number ?? undefined,
        shippedAt: item.shipped_at ?? undefined,
        deliveredAt: item.delivered_at ?? undefined,
      });
      itemsByOrder.set(item.order_id, existing);
    }

    return ordersData.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerId: o.customer_id,
      customerName: o.customer_name,
      customerEmail: o.customer_email,
      shippingAddress: o.shipping_address as any,
      paymentMethod: o.payment_method as any,
      paymentStatus: o.payment_status as PaymentStatus,
      status: o.status as OrderStatus,
      subtotal: o.subtotal,
      shippingFee: o.shipping_fee,
      discountAmount: o.discount_amount,
      totalAmount: o.total_amount,
      notes: o.notes ?? undefined,
      placedAt: o.placed_at,
      items: itemsByOrder.get(o.id) || [],
    }));
  } catch (err) {
    console.warn("[Supabase] Network error fetching orders:", err);
    return null;
  }
}

export async function insertRemoteOrder(order: Order): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error: orderErr } = await sb.from("orders").insert({
      id: order.id,
      order_number: order.orderNumber,
      customer_id: order.customerId,
      customer_name: order.customerName,
      customer_email: order.customerEmail,
      shipping_address: order.shippingAddress as any,
      payment_method: order.paymentMethod,
      payment_status: order.paymentStatus,
      status: order.status,
      subtotal: order.subtotal,
      shipping_fee: order.shippingFee,
      discount_amount: order.discountAmount,
      total_amount: order.totalAmount,
      placed_at: order.placedAt,
    });

    if (orderErr) {
      console.error("[Supabase] Failed to insert order:", orderErr.message);
      return false;
    }

    if (order.items.length > 0) {
      const itemsPayload = order.items.map((item) => ({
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
        shipped_at: item.shippedAt ?? null,
        delivered_at: item.deliveredAt ?? null,
      }));

      const { error: itemsErr } = await sb.from("order_items").insert(itemsPayload);
      if (itemsErr) {
        console.error("[Supabase] Failed to insert order items:", itemsErr.message);
      }
    }

    return true;
  } catch (err) {
    console.error("[Supabase] Insert order exception:", err);
    return false;
  }
}

export async function updateRemoteOrderItemStatus(
  orderId: string,
  itemId: string,
  status: OrderStatus,
  tracking?: { carrier?: string; trackingNumber?: string }
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const patch: Database["public"]["Tables"]["order_items"]["Update"] = { status };
    if (status === "shipped") {
      patch.shipped_at = new Date().toISOString();
      if (tracking?.carrier) patch.carrier = tracking.carrier;
      if (tracking?.trackingNumber) patch.tracking_number = tracking.trackingNumber;
    } else if (status === "delivered") {
      patch.delivered_at = new Date().toISOString();
    }

    const { error } = await sb
      .from("order_items")
      .update(patch)
      .eq("id", itemId)
      .eq("order_id", orderId);

    return !error;
  } catch {
    return false;
  }
}

export async function updateRemoteOrderStatus(
  orderId: string,
  patch: { status?: OrderStatus; paymentStatus?: PaymentStatus; notes?: string }
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const updatePayload: Database["public"]["Tables"]["orders"]["Update"] = {};
    if (patch.status) updatePayload.status = patch.status;
    if (patch.paymentStatus) updatePayload.payment_status = patch.paymentStatus;
    if (patch.notes !== undefined) updatePayload.notes = patch.notes;

    const { error } = await sb.from("orders").update(updatePayload).eq("id", orderId);
    return !error;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PROFILES SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteProfiles(): Promise<User[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb.from("profiles").select("*");
    if (error || !data) return null;

    return data.map((p) => ({
      id: p.id,
      email: p.email,
      role: (p.role as Role) || "customer",
      emailVerified: true,
      firstName: p.first_name,
      lastName: p.last_name,
      fullName: p.full_name || `${p.first_name} ${p.last_name}`.trim(),
      phone: p.phone,
      avatarUrl: p.avatar_url,
      isActive: p.is_active,
      brandName: p.brand_name,
      brandLocation: p.brand_location,
      brandTagline: p.brand_tagline,
      brandStatus: p.brand_status as any,
      sellerStatus: p.seller_status as any,
      sellerProfileId: p.seller_profile_id,
      sellerApplicationId: p.seller_application_id,
      sellerApplicationStatus: p.seller_application_status as any,
      sellerApplicationNumber: null,
      sellerApplicationActionReason: null,
      sellerApplicationRejectionReason: null,
      brandId: null,
      brandPublicId: null,
      storeName: p.brand_name,
      pendingSellerOnboarding: false,
      addresses: [],
      createdAt: p.created_at,
    }));
  } catch {
    return null;
  }
}

export async function upsertRemoteProfile(user: User): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb.from("profiles").upsert(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        first_name: user.firstName,
        last_name: user.lastName,
        full_name: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
        phone: user.phone ?? null,
        avatar_url: user.avatarUrl ?? null,
        is_active: user.isActive,
        brand_name: user.brandName ?? null,
        brand_location: user.brandLocation ?? null,
        brand_tagline: user.brandTagline ?? null,
        brand_status: user.brandStatus ?? null,
        seller_status: user.sellerStatus ?? null,
        seller_profile_id: user.sellerProfileId ?? null,
        seller_application_id: user.sellerApplicationId ?? null,
        seller_application_status: user.sellerApplicationStatus ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    return !error;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// REVIEWS SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteReviews(productId?: string): Promise<CustomerReviewItem[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    let query = sb
      .from("product_reviews")
      .select("*")
      .order("created_at", { ascending: false });

    if (productId) {
      query = query.eq("product_id", productId);
    }

    const { data, error } = await query;
    if (error || !data) return null;

    return data.map((r) => ({
      id: r.id,
      productId: r.product_id,
      productName: "",
      productImage: "",
      brandName: "",
      customerId: r.customer_id,
      customerName: r.customer_name,
      rating: r.rating,
      title: r.title || "",
      body: r.body || "",
      created_at: r.created_at,
      verifiedPurchase: r.verified_purchase,
    }));
  } catch {
    return null;
  }
}

export async function insertRemoteReview(review: CustomerReviewItem): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb.from("product_reviews").insert({
      id: review.id,
      product_id: review.productId,
      customer_id: review.customerId,
      customer_name: review.customerName,
      rating: review.rating,
      title: review.title,
      body: review.body,
      verified_purchase: review.verifiedPurchase,
      status: "published",
    });

    return !error;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// RETURNS SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteReturns(): Promise<ReturnRequest[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb
      .from("return_requests")
      .select("*")
      .order("requested_at", { ascending: false });

    if (error || !data) return null;

    return data.map((r) => ({
      id: r.id,
      returnNumber: r.return_number,
      orderId: r.order_id,
      orderNumber: r.order_number,
      customerId: r.customer_id,
      productId: r.product_id,
      productName: r.product_name,
      productImage: r.product_image,
      brandName: r.brand_name,
      size: r.size ?? undefined,
      color: r.color ?? undefined,
      quantity: r.quantity,
      reason: r.reason,
      notes: r.notes ?? undefined,
      status: r.status as any,
      refundAmount: r.refund_amount,
      requestedAt: r.requested_at,
      courier: r.courier ?? undefined,
      waybillNumber: r.waybill_number ?? undefined,
    }));
  } catch {
    return null;
  }
}

export async function insertRemoteReturn(ret: ReturnRequest): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb.from("return_requests").insert({
      id: ret.id,
      return_number: ret.returnNumber,
      order_id: ret.orderId,
      order_number: ret.orderNumber,
      customer_id: ret.customerId,
      product_id: ret.productId,
      product_name: ret.productName,
      product_image: ret.productImage,
      brand_name: ret.brandName,
      size: ret.size ?? null,
      color: ret.color ?? null,
      quantity: ret.quantity,
      reason: ret.reason,
      notes: ret.notes ?? null,
      status: ret.status,
      refund_amount: ret.refundAmount,
      requested_at: ret.requestedAt,
      courier: ret.courier ?? null,
      waybill_number: ret.waybillNumber ?? null,
    });

    return !error;
  } catch {
    return false;
  }
}

export async function updateRemoteReturnStatus(
  returnId: string,
  status: string,
  notes?: string,
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const mapped = status === "rejected" ? "declined" : status;
    const { error } = await sb
      .from("return_requests")
      .update({
        status: mapped,
        ...(notes !== undefined ? { notes } : {}),
      })
      .eq("id", returnId);
    return !error;
  } catch {
    return false;
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// SELLER APPLICATIONS SYNC
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchRemoteSellerApplications(): Promise<AdminSellerApplication[] | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb
      .from("seller_applications")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error || !data) {
      console.warn("[Supabase] Failed to fetch seller applications:", error?.message);
      return null;
    }

    return data.map((row) => {
      const personal = (row.personal_details as Record<string, string> | null) || {};
      const store = (row.store_details as Record<string, any> | null) || {};
      const business = (row.business_details as Record<string, any> | null) || {};
      return {
        id: row.id,
        application_number: row.application_number,
        profile_id: row.user_id,
        status: row.status as any,
        seller_type: row.seller_type as any,
        country: row.country,
        personal_details: personal,
        business_details: business,
        store_details: store,
        action_required_reason: row.action_required_reason,
        rejection_reason: row.rejection_reason,
        created_at: row.created_at,
        updated_at: row.updated_at,
        submitted_at: row.submitted_at,
        applicantName:
          personal.full_legal_name ||
          (store.brand_name as string) ||
          (store.store_name as string) ||
          "Marketplace Applicant",
        applicantEmail: personal.email || "",
      };
    });
  } catch (err) {
    console.warn("[Supabase] Exception fetching seller applications:", err);
    return null;
  }
}

export async function upsertRemoteSellerApplication(app: {
  id: string;
  profile_id?: string;
  user_id?: string;
  application_number?: string;
  status?: string;
  seller_type?: string;
  country?: string;
  personal_details?: Record<string, any>;
  business_details?: Record<string, any>;
  store_details?: Record<string, any>;
  action_required_reason?: string | null;
  rejection_reason?: string | null;
  submitted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const userId = app.profile_id || app.user_id;
    if (!userId) return false;

    const { error } = await sb.from("seller_applications").upsert(
      {
        id: app.id,
        user_id: userId,
        application_number: app.application_number || `APP-${app.id.slice(0, 8).toUpperCase()}`,
        status: app.status || "submitted",
        seller_type: app.seller_type || "individual",
        country: app.country || "South Africa",
        personal_details: app.personal_details || {},
        business_details: app.business_details || {},
        store_details: app.store_details || {},
        action_required_reason: app.action_required_reason ?? null,
        rejection_reason: app.rejection_reason ?? null,
        submitted_at: app.submitted_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      console.warn("[Supabase] Upsert seller application error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Upsert seller application exception:", err);
    return false;
  }
}

export async function updateRemoteSellerApplicationStatus(
  applicationId: string,
  status: string,
  reason?: string
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const patch: Database["public"]["Tables"]["seller_applications"]["Update"] = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (status === "action_required") {
      patch.action_required_reason = reason ?? null;
      patch.rejection_reason = null;
    } else if (status === "rejected") {
      patch.rejection_reason = reason ?? null;
      patch.action_required_reason = null;
    } else if (status === "approved") {
      patch.action_required_reason = null;
      patch.rejection_reason = null;
    }

    const { error } = await sb.from("seller_applications").update(patch).eq("id", applicationId);
    return !error;
  } catch {
    return false;
  }
}
