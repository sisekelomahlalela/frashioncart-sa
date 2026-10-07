import { PRODUCTS } from "@/lib/mock-data";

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
  const brands = new Map<string, PublicBrand>();
  for (const product of PRODUCTS) {
    if (brands.has(product.brandSlug)) continue;
    brands.set(product.brandSlug, {
      id: product.brandSlug,
      slug: product.brandSlug,
      name: product.brand,
      location: "South Africa",
      tagline: "Independent designer",
      verified: false,
      rating: product.rating ?? 0,
      reviews: 0,
      createdAt: product.createdAt,
    });
  }
  return [...brands.values()];
}
