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

  // 1. Discover approved seller applications
  try {
    const rawApps = localStorage.getItem("frashioncart.local.seller-applications");
    if (rawApps) {
      const applications = JSON.parse(rawApps) as Record<string, any>;
      for (const app of Object.values(applications)) {
        if (app.status === "approved" && app.store_details?.store_name) {
          const name = String(app.store_details.store_name);
          const slug =
            app.store_details.brand_slug ||
            name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
          brands.set(slug, {
            id: app.id || slug,
            slug,
            name,
            location: app.personal_details?.city
              ? `${app.personal_details.city}, South Africa`
              : "South Africa",
            tagline: app.store_details?.tagline || "Independent South African fashion label",
            verified: true,
            rating: 5.0,
            reviews: 1,
            createdAt: app.created_at || new Date().toISOString(),
          });
        }
      }
    }
  } catch (e) {
    console.error("Could not read approved seller applications for brands", e);
  }

  // 2. Discover seller products added in the marketplace
  try {
    const rawProds = localStorage.getItem("frashioncart.products");
    if (rawProds) {
      const prods = JSON.parse(rawProds) as Array<{
        brand: string;
        brandSlug: string;
        rating?: number;
        createdAt?: string;
      }>;
      for (const p of prods) {
        if (p.brandSlug && !brands.has(p.brandSlug)) {
          brands.set(p.brandSlug, {
            id: p.brandSlug,
            slug: p.brandSlug,
            name: p.brand,
            location: "South Africa",
            tagline: "Independent South African designer",
            verified: true,
            rating: p.rating ?? 4.8,
            reviews: 0,
            createdAt: p.createdAt || new Date().toISOString(),
          });
        }
      }
    }
  } catch (e) {
    console.error("Could not read seller products for brands", e);
  }

  // 3. Fallback to catalog showroom designer labels
  for (const product of PRODUCTS) {
    if (brands.has(product.brandSlug)) continue;
    brands.set(product.brandSlug, {
      id: product.brandSlug,
      slug: product.brandSlug,
      name: product.brand,
      location: "South Africa",
      tagline: "Curated showroom designer",
      verified: false,
      rating: product.rating ?? 0,
      reviews: 0,
      createdAt: product.createdAt,
    });
  }

  return [...brands.values()];
}
