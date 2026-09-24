import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type ProductReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  created_at: string;
};

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabaseClient()
    .from("reviews")
    .select("id, rating, title, body, created_at")
    .eq("product_id", productId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function submitProductReview(input: {
  productId: string;
  customerId: string;
  rating: number;
  body: string | null;
}): Promise<ProductReview> {
  const { data, error } = await getSupabaseClient()
    .from("reviews")
    .insert({
      product_id: input.productId,
      customer_id: input.customerId,
      rating: input.rating,
      body: input.body,
    })
    .select("id, rating, title, body, created_at")
    .single();
  if (error) throw error;
  return data;
}
