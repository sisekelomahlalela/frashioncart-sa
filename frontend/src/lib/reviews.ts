export type ProductReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  created_at: string;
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

export async function submitProductReview(input: {
  productId: string;
  customerId: string;
  rating: number;
  body: string | null;
}): Promise<ProductReview> {
  if (!input.customerId) throw new Error("Sign in to the local demo before leaving a review.");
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
    console.error("Could not save local product review", error);
    throw new Error("Your review could not be saved in this browser.");
  }
  return review;
}
