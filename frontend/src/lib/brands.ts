import { PRODUCTS, type Product } from "@/lib/mock-data";
import {
  fetchRemoteSellerApplications,
  fetchRemoteProfiles,
  fetchRemoteProducts,
} from "@/lib/supabase/service";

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
  logoUrl?: string;
  bannerUrl?: string;
  designerName?: string;
  productsCount?: number;
};

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function getPublicBrands(providedProducts?: Product[]): Promise<PublicBrand[]> {
  const brands = new Map<string, PublicBrand>();

  const registerBrand = (b: Partial<PublicBrand> & { name: string; slug?: string }) => {
    const cleanName = b.name.trim();
    if (!cleanName) return;
    const slug = b.slug?.trim() ? slugify(b.slug) : slugify(cleanName);
    if (!slug) return;

    const existing = brands.get(slug);
    if (existing) {
      if (!existing.location || existing.location === "South Africa") {
        if (b.location && b.location !== "South Africa") existing.location = b.location;
      }
      if (!existing.tagline || existing.tagline.includes("Curated showroom")) {
        if (b.tagline) existing.tagline = b.tagline;
      }
      if (b.logoUrl && !existing.logoUrl) existing.logoUrl = b.logoUrl;
      if (b.bannerUrl && !existing.bannerUrl) existing.bannerUrl = b.bannerUrl;
      if (b.designerName && !existing.designerName) existing.designerName = b.designerName;
      if (b.verified) existing.verified = true;
      if (b.productsCount) {
        existing.productsCount = (existing.productsCount || 0) + b.productsCount;
      }
      return;
    }

    brands.set(slug, {
      id: b.id || slug,
      slug,
      name: cleanName,
      location: b.location || "South Africa",
      tagline: b.tagline || "Independent South African fashion label",
      verified: b.verified ?? true,
      rating: b.rating ?? 5.0,
      reviews: b.reviews ?? 1,
      createdAt: b.createdAt || new Date().toISOString(),
      logoUrl: b.logoUrl,
      bannerUrl: b.bannerUrl,
      designerName: b.designerName,
      productsCount: b.productsCount || 0,
    });
  };

  // 0. Discover authoritative approved storefronts from backend API (service-role PostgreSQL)
  let serverBrandsLoaded = false;
  if (typeof window !== "undefined" && typeof fetch === "function") {
    try {
      const resp = await fetch("/api/brands", { headers: { Accept: "application/json" } });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          brands?: PublicBrand[];
        };
        if (data.ok && Array.isArray(data.brands)) {
          serverBrandsLoaded = true;
          for (const sbBrand of data.brands) {
            if (sbBrand?.name) {
              registerBrand({
                id: sbBrand.id || sbBrand.slug,
                slug: sbBrand.slug,
                name: sbBrand.name,
                location: sbBrand.location || "South Africa",
                tagline: sbBrand.tagline || "Verified independent South African atelier",
                verified: Boolean(sbBrand.verified),
                rating: sbBrand.rating ?? 5.0,
                reviews: sbBrand.reviews ?? 1,
                createdAt: sbBrand.createdAt,
                logoUrl: sbBrand.logoUrl,
                bannerUrl: sbBrand.bannerUrl,
                productsCount: sbBrand.productsCount || 0,
              });
            }
          }
        }
      }
    } catch {
      // Offline / SSR unit test fallback below
    }
  }

  // 1-2. Offline / direct Supabase fallback ONLY when /api/brands was unreachable
  if (!serverBrandsLoaded) {
    try {
      const remoteApps = await fetchRemoteSellerApplications();
      if (remoteApps && remoteApps.length > 0) {
        for (const app of remoteApps) {
          if (app.status === "approved") {
            const store = (app.store_details as Record<string, any>) || {};
            const personal = (app.personal_details as Record<string, any>) || {};
            const brandName = (
              (store.brand_name as string) ||
              (store.store_name as string) ||
              app.applicantName ||
              ""
            ).trim();
            if (brandName) {
              const city = personal.city ? `${personal.city}, South Africa` : "South Africa";
              registerBrand({
                id: app.id,
                name: brandName,
                slug: (store.brand_slug as string) || slugify(brandName),
                location: city,
                tagline: (store.tagline as string) || "Verified independent South African atelier",
                verified: true,
                logoUrl: store.logo_url as string | undefined,
                bannerUrl: store.banner_url as string | undefined,
                designerName: (personal.full_legal_name as string) || app.applicantName,
                createdAt: app.created_at,
              });
            }
          }
        }
      }
    } catch (err) {
      console.warn("[Brands] Failed to fetch remote seller applications:", err);
    }

    try {
      const remoteProfiles = await fetchRemoteProfiles();
      if (remoteProfiles && remoteProfiles.length > 0) {
        for (const p of remoteProfiles) {
          if ((p.role === "seller" || p.sellerStatus === "approved") && p.brandName && p.isActive !== false) {
            registerBrand({
              id: p.id,
              name: p.brandName,
              slug: slugify(p.brandName),
              location: p.brandLocation || "South Africa",
              tagline: p.brandTagline || "Independent South African fashion designer",
              verified: p.sellerStatus === "approved",
              designerName: p.fullName || undefined,
              logoUrl: p.avatarUrl || undefined,
              createdAt: p.createdAt,
            });
          }
        }
      }
    } catch (err) {
      console.warn("[Brands] Failed to fetch remote profiles:", err);
    }
  }

  // 3. LocalStorage fallback ONLY when backend API was unreachable
  if (!serverBrandsLoaded) {
    try {
      const rawApps = localStorage.getItem("frashioncart.local.seller-applications");
      if (rawApps) {
        const applications = JSON.parse(rawApps) as Record<string, any>;
        for (const app of Object.values(applications)) {
          if (
            app.status === "approved" &&
            (app.store_details?.brand_name || app.store_details?.store_name)
          ) {
            const name = String(app.store_details.brand_name || app.store_details.store_name);
            const city = app.personal_details?.city
              ? `${app.personal_details.city}, South Africa`
              : "South Africa";
            registerBrand({
              id: app.id,
              name,
              slug: (app.store_details.brand_slug as string) || slugify(name),
              location: city,
              tagline: app.store_details.tagline || "Independent South African fashion label",
              verified: true,
              logoUrl: app.store_details.logo_url,
              bannerUrl: app.store_details.banner_url,
              createdAt: app.created_at,
            });
          }
        }
      }
    } catch (err) {
      console.warn("[Brands] Failed to read local seller applications:", err);
    }

    // 4. Discover logged-in local seller brand when offline
    try {
      const rawUser = localStorage.getItem("frashioncart.local.user");
      if (rawUser) {
        const user = JSON.parse(rawUser);
        if (user && user.brandName && (user.role === "seller" || user.sellerStatus === "approved")) {
          registerBrand({
            id: user.id,
            name: user.brandName,
            slug: user.brandPublicId || slugify(user.brandName),
            location: user.brandLocation || "South Africa",
            tagline: user.brandTagline || "Independent South African fashion designer",
            verified: user.sellerStatus === "approved",
            designerName: user.fullName,
            logoUrl: user.avatarUrl || undefined,
            createdAt: user.createdAt,
          });
        }
      }
    } catch {}
  }

  // 5. Discover brands from all products in the catalogue
  const productPool: Product[] = [];
  if (providedProducts && providedProducts.length > 0) {
    productPool.push(...providedProducts);
  }
  try {
    const rawProds = localStorage.getItem("frashioncart.products");
    if (rawProds) {
      const parsed = JSON.parse(rawProds);
      if (Array.isArray(parsed)) productPool.push(...parsed);
    }
  } catch {}

  if (productPool.length === 0) {
    try {
      const remote = await fetchRemoteProducts();
      if (remote && remote.length > 0) productPool.push(...remote);
    } catch {}
  }

  productPool.push(...PRODUCTS);

  const deletedSet = new Set<string>();
  try {
    const rawDel = localStorage.getItem("frashioncart.deleted_products");
    if (rawDel) {
      const parsed = JSON.parse(rawDel);
      if (Array.isArray(parsed)) parsed.forEach((id) => deletedSet.add(String(id)));
    }
  } catch {}

  for (const p of productPool) {
    if (!p || !p.brand || deletedSet.has(String(p.id))) continue;
    const cleanBrand = p.brand.trim();
    if (!cleanBrand) continue;
    const slug = p.brandSlug ? slugify(p.brandSlug) : slugify(cleanBrand);
    registerBrand({
      id: slug,
      slug,
      name: cleanBrand,
      location: "South Africa",
      tagline: "Independent South African atelier",
      verified: true,
      rating: p.rating ?? 5.0,
      createdAt: p.createdAt || new Date().toISOString(),
      productsCount: 1,
    });
  }

  return Array.from(brands.values());
}
