import type { Product } from "./mock-data";
import { fetchRemoteReviews, insertRemoteReview } from "./supabase/service";

export type ProductReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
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
  status: "published" | "pending_review";
};

const STORAGE_KEY = "frashioncart.local.reviews";

function readReviews(): Record<string, ProductReview[]> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ProductReview[]>;
  } catch (error) {
    console.error("Could not read local product reviews", error);
    return {};
  }
}

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  const local = readReviews()[productId] ?? [];
  try {
    const remote = await fetchRemoteReviews(productId);
    if (remote && remote.length > 0) {
      const map = new Map<string, ProductReview>();
      for (const r of remote) {
        map.set(r.id, {
          id: r.id,
          rating: r.rating,
          title: r.title || null,
          body: r.body || null,
          created_at: r.created_at,
        });
      }
      for (const r of local) {
        if (!map.has(r.id)) map.set(r.id, r);
      }
      return Array.from(map.values());
    }
  } catch {}
  return local;
}

export function listAllProductReviews(products: Product[]): AdminReviewItem[] {
  if (typeof window === "undefined") return [];
  const allMap = readReviews();
  const productLookup = new Map(products.map((p) => [p.id, p]));
  const results: AdminReviewItem[] = [];

  for (const [productId, reviews] of Object.entries(allMap)) {
    const product = productLookup.get(productId);
    for (const r of reviews) {
      results.push({
        id: r.id,
        productId,
        productName: product?.name || `Product #${productId}`,
        brandName: product?.brand || "Marketplace Brand",
        author: "Verified Customer",
        rating: r.rating,
        text: r.body || "(No comment provided)",
        date: r.created_at ? new Date(r.created_at).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        status: "published",
      });
    }
  }
  return results.sort((a, b) => b.date.localeCompare(a.date));
}

export async function submitProductReview(input: {
  productId: string;
  customerId: string;
  rating: number;
  body: string | null;
}): Promise<ProductReview> {
  if (!input.customerId) throw new Error("Please sign in to your account before leaving a review.");
  const review: ProductReview = {
    id: crypto.randomUUID(),
    rating: input.rating,
    title: null,
    body: input.body,
    created_at: new Date().toISOString(),
  };
  const reviews = readReviews();
  reviews[input.productId] = [review, ...(reviews[input.productId] ?? [])];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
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
    customerName: "Verified Customer",
    rating: input.rating,
    title: "",
    body: input.body || "",
    created_at: review.created_at,
    verifiedPurchase: true,
  });

  return review;
}
