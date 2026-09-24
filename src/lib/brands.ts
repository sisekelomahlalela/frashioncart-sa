import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type PublicBrand = {
  id: string;
  slug: string;
  name: string;
  location: string;
  tagline: string;
  verified: boolean;
  rating: number;
  reviews: number;
  createdAt: string;
};

export async function getPublicBrands(): Promise<PublicBrand[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabaseClient()
    .from("seller_profiles")
    .select(
      "id, store_name, store_slug, store_description, is_verified, average_rating, total_reviews, created_at",
    )
    .eq("status", "approved")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((brand) => ({
    id: brand.id,
    slug: brand.store_slug,
    name: brand.store_name,
    location: "South Africa",
    tagline: brand.store_description || "Independent designer",
    verified: brand.is_verified,
    rating: Number(brand.average_rating ?? 0),
    reviews: brand.total_reviews,
    createdAt: brand.created_at,
  }));
}
