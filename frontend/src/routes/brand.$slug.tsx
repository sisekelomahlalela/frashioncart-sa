import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { useProducts } from "@/lib/products-store";
import { getPublicBrands, slugify, type PublicBrand } from "@/lib/brands";
import { useEffect, useState } from "react";
import { BadgeCheck, Star, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/brand/$slug")({
  head: ({ params }) => {
    const slugName = params.slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    const title = `${slugName} — South African Designer Atelier | FrashionCart S.A.`;
    const desc = `Explore the official collection from independent South African designer ${slugName} on FrashionCart S.A. Handcrafted pieces, authentic luxury fashion, and nationwide delivery across South Africa.`;
    const canonical = `https://frashioncart.com/brand/${params.slug}`;

    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: canonical },
        { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
        { property: "og:locale", content: "en_ZA" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "twitter:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      ],
      links: [{ rel: "canonical", href: canonical }],
    };
  },
  component: BrandStore,
});

function BrandStore() {
  const { slug } = Route.useParams();
  const { byBrandSlug, all } = useProducts();
  const [brands, setBrands] = useState<PublicBrand[]>([]);
  const [loaded, setLoaded] = useState(false);
  const products = byBrandSlug(slug);

  useEffect(() => {
    let cancelled = false;
    const refreshBrands = () => {
      void getPublicBrands(all)
        .then((res) => {
          if (!cancelled) {
            setBrands(res);
            setLoaded(true);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setBrands([]);
            setLoaded(true);
          }
        });
    };
    refreshBrands();
    window.addEventListener("frashioncart.governance-updated", refreshBrands);
    window.addEventListener("frashioncart.storefront-deleted", refreshBrands);
    window.addEventListener("frashioncart.seller-application-updated", refreshBrands);
    return () => {
      cancelled = true;
      window.removeEventListener("frashioncart.governance-updated", refreshBrands);
      window.removeEventListener("frashioncart.storefront-deleted", refreshBrands);
      window.removeEventListener("frashioncart.seller-application-updated", refreshBrands);
    };
  }, [all]);

  const normalizedSlug = slug.toLowerCase();
  let brand = brands.find(
    (entry) =>
      entry.slug.toLowerCase() === normalizedSlug ||
      slugify(entry.name) === normalizedSlug ||
      entry.name.toLowerCase() === normalizedSlug,
  );

  // Fallback: If brand not yet discovered in directory but products exist for this slug
  if (!brand && products.length > 0) {
    const first = products[0];
    brand = {
      id: first.brandSlug || normalizedSlug,
      slug: first.brandSlug || normalizedSlug,
      name: first.brand,
      location: "South Africa",
      tagline: "Independent South African designer atelier",
      verified: true,
      rating: first.rating || 5.0,
      reviews: 1,
      createdAt: first.createdAt,
    };
  }

  if (!brand && !loaded) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-[1400px] px-6 py-12 md:px-10">
          <div className="h-4 w-24 skeleton mb-8" />
          <div className="flex items-center gap-6 border-b border-border pb-10">
            <div className="h-20 w-20 skeleton" />
            <div className="space-y-3">
              <div className="h-3 w-28 skeleton" />
              <div className="h-10 w-64 skeleton" />
              <div className="h-4 w-80 skeleton" />
            </div>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!brand) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="eyebrow mb-3">Brand not found</div>
          <h1 className="font-display text-4xl">We can't find this atelier.</h1>
          <Link
            to="/brands"
            className="mt-6 inline-block border-b border-foreground pb-0.5 text-xs uppercase tracking-widest"
          >
            All brands
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const brandSchema = {
    "@context": "https://schema.org",
    "@type": "Brand",
    name: brand.name,
    url: `https://frashioncart.com/brand/${brand.slug}`,
    description: `${brand.name} — Independent South African fashion designer atelier on FrashionCart.`,
    ...(brand.rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: brand.rating,
            reviewCount: brand.reviews || 1,
          },
        }
      : {}),
  };

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(brandSchema) }}
      />
      <SiteHeader />
      <div className="mx-auto max-w-[1400px] px-6 py-8 md:px-10">
        <Link
          to="/brands"
          className="inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All brands
        </Link>

        <header className="mt-8 border-b border-border pb-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="grid h-20 w-20 place-items-center bg-secondary font-display text-3xl border border-border overflow-hidden">
              {brand.logoUrl ? (
                <img src={brand.logoUrl} alt={brand.name} className="h-full w-full object-cover" />
              ) : (
                brand.name[0]
              )}
            </div>
            <div>
              <div className="eyebrow mb-2">{brand.location}</div>
              <h1 className="font-display text-5xl md:text-6xl flex items-center gap-3">
                {brand.name}
                {brand.verified && <BadgeCheck className="h-6 w-6" aria-label="Verified" />}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground max-w-lg">{brand.tagline}</p>
            </div>
          </div>
          <div className="flex gap-6 text-sm">
            <div>
              <div className="eyebrow">Rating</div>
              <div className="mt-1 inline-flex items-center gap-1">
                {brand.rating > 0 ? brand.rating.toFixed(1) : "New"}{" "}
                {brand.rating > 0 && <Star className="h-3.5 w-3.5 fill-foreground" />}
              </div>
            </div>
            <div>
              <div className="eyebrow">Products</div>
              <div className="mt-1">{products.length}</div>
            </div>
          </div>
        </header>

        <div className="mt-12">
          {products.length === 0 ? (
            <div className="py-24 text-center text-sm text-muted-foreground">
              This brand hasn't listed any pieces yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
