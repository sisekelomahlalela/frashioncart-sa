import type { Product } from "./mock-data";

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
  return readReviews()[productId] ?? [];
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
  return review;
}
