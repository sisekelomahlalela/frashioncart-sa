import type { Product } from "./mock-data";
import { fetchRemoteReviews, insertRemoteReview } from "./supabase/service";

export type ProductReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  author?: string;
  status?: "published" | "pending_review" | "rejected";
  created_at: string;
};

export type AdminReviewItem = {
  id: string;
  productId: string;
  productName: string;
  brandName: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  status: "published" | "pending_review" | "rejected";
};

const STORAGE_KEY = "frashioncart.local.reviews";
const USER_REVIEWS_KEY = "frashioncart.user_reviews";
const MODERATION_KEY = "frashioncart.admin.review_moderation";

type StoredCustomerReview = {
  id: string;
  productId: string;
  productName?: string;
  brandName?: string;
  customerId?: string;
  customerName?: string;
  rating: number;
  title?: string;
  body?: string;
  created_at: string;
};

function readModerationMap(): Record<string, "published" | "pending_review" | "rejected"> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(MODERATION_KEY) || "{}") as Record<
      string,
      "published" | "pending_review" | "rejected"
    >;
  } catch {
    return {};
  }
}

export function moderateProductReview(
  reviewId: string,
  status: "published" | "rejected",
): void {
  if (typeof window === "undefined") return;
  const map = readModerationMap();
  map[reviewId] = status;
  try {
    localStorage.setItem(MODERATION_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event("frashioncart.reviews-updated"));
  } catch {
    // ignore
  }
}

function readReviews(): Record<string, ProductReview[]> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ProductReview[]>;
  } catch (error) {
    console.error("Could not read local product reviews", error);
    return {};
  }
}

function readCustomerAccountReviews(): StoredCustomerReview[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_REVIEWS_KEY) || "[]") as StoredCustomerReview[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  const modMap = readModerationMap();
  const local = readReviews()[productId] ?? [];
  const accountReviews: ProductReview[] = readCustomerAccountReviews()
    .filter((r) => r.productId === productId)
    .map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title || null,
      body: r.body || null,
      author: r.customerName,
      created_at: r.created_at,
    }));

  const map = new Map<string, ProductReview>();
  for (const r of [...local, ...accountReviews]) {
    const status = modMap[r.id] || r.status || "published";
    if (status === "rejected") continue;
    map.set(r.id, { ...r, status });
  }

  try {
    const remote = await fetchRemoteReviews(productId);
    if (remote && remote.length > 0) {
      for (const r of remote) {
        const status = modMap[r.id] || "published";
        if (status === "rejected") continue;
        if (!map.has(r.id)) {
          map.set(r.id, {
            id: r.id,
            rating: r.rating,
            title: r.title || null,
            body: r.body || null,
            author: r.customerName,
            status,
            created_at: r.created_at,
          });
        }
      }
    }
  } catch {
    // ignore remote fetch errors
  }

  return Array.from(map.values()).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function listAllProductReviews(products: Product[]): AdminReviewItem[] {
  if (typeof window === "undefined") return [];
  const allMap = readReviews();
  const modMap = readModerationMap();
  const accountReviews = readCustomerAccountReviews();
  const productLookup = new Map(products.map((p) => [p.id, p]));
  const seenIds = new Set<string>();
  const results: AdminReviewItem[] = [];

  for (const [productId, reviews] of Object.entries(allMap)) {
    const product = productLookup.get(productId);
    for (const r of reviews) {
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      results.push({
        id: r.id,
        productId,
        productName: product?.name || `Product #${productId}`,
        brandName: product?.brand || "Marketplace Brand",
        author: r.author || "Verified Customer",
        rating: r.rating,
        text: r.body || r.title || "(No comment provided)",
        date: r.created_at
          ? new Date(r.created_at).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0],
        status: modMap[r.id] || r.status || "published",
      });
    }
  }

  for (const r of accountReviews) {
    if (seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    const product = productLookup.get(r.productId);
    results.push({
      id: r.id,
      productId: r.productId,
      productName: r.productName || product?.name || `Product #${r.productId}`,
      brandName: r.brandName || product?.brand || "Marketplace Brand",
      author: r.customerName || "Verified Customer",
      rating: r.rating,
      text: r.body || r.title || "(No comment provided)",
      date: r.created_at
        ? new Date(r.created_at).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      status: modMap[r.id] || "published",
    });
  }

  return results.sort((a, b) => b.date.localeCompare(a.date));
}

export async function submitProductReview(input: {
  productId: string;
  customerId: string;
  customerName?: string;
  rating: number;
  body: string | null;
}): Promise<ProductReview> {
  if (!input.customerId) {
    throw new Error("Please sign in to your account before leaving a review.");
  }
  const review: ProductReview = {
    id: crypto.randomUUID(),
    rating: input.rating,
    title: null,
    body: input.body,
    author: input.customerName || "Verified Customer",
    status: "published",
    created_at: new Date().toISOString(),
  };
  const reviews = readReviews();
  reviews[input.productId] = [review, ...(reviews[input.productId] ?? [])];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
    window.dispatchEvent(new Event("frashioncart.reviews-updated"));
  } catch (error) {
    console.error("Could not save product review", error);
    throw new Error("Your review could not be saved at this time.");
  }

  // Persist to Supabase cloud database
  void insertRemoteReview({
    id: review.id,
    productId: input.productId,
    productName: "",
    productImage: "",
    brandName: "",
    customerId: input.customerId,
    customerName: input.customerName || "Verified Customer",
    rating: input.rating,
    title: "",
    body: input.body || "",
    created_at: review.created_at,
    verifiedPurchase: true,
  });

  return review;
}
