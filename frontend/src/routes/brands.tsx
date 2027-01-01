import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useProducts } from "@/lib/products-store";
import { getPublicBrands, slugify, type PublicBrand } from "@/lib/brands";
import { useEffect, useState } from "react";
import { BadgeCheck, ArrowRight, Star, Store } from "lucide-react";

export const Route = createFileRoute("/brands")({
  head: () => ({
    meta: [
      { title: "Independent South African Fashion Designers & Ateliers — FrashionCart S.A." },
      {
        name: "description",
        content:
          "Explore South Africa's premier directory of verified independent fashion designers, luxury labels, and streetwear ateliers across Johannesburg, Cape Town, and Durban.",
      },
      { property: "og:title", content: "Independent South African Fashion Designers & Ateliers — FrashionCart S.A." },
      {
        property: "og:description",
        content:
          "Directory of verified independent fashion designers and luxury ateliers in South Africa. Shop authentic local collections.",
      },
      { property: "og:url", content: "https://frashioncart.com/brands" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      { property: "og:locale", content: "en_ZA" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Independent South African Fashion Designers & Ateliers — FrashionCart S.A." },
      { name: "twitter:description", content: "Discover South Africa's finest fashion designers and independent ateliers." },
      { name: "twitter:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/brands" }],
  }),
  component: BrandsPage,
});

function BrandsPage() {
  const { all } = useProducts();
  const [brands, setBrands] = useState<PublicBrand[]>([]);
  const [loaded, setLoaded] = useState(false);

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
          if (!cancelled) setLoaded(true);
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

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-[1440px] px-6 py-12 md:px-10">
        <div className="eyebrow mb-3">The ateliers</div>
        <div className="mb-12 flex items-end justify-between gap-4">
          <h1 className="font-display text-5xl md:text-6xl">
            Brands<span className="text-primary">.</span>
          </h1>
          <Link
            to="/sell"
            className="text-link hidden md:inline-flex items-center gap-2 text-primary"
          >
            Become a seller <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {!loaded ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="border border-border overflow-hidden">
                <div className="aspect-[16/9] skeleton" />
                <div className="p-5 space-y-2">
                  <div className="h-5 w-32 skeleton" />
                  <div className="h-3 w-24 skeleton" />
                  <div className="h-3 w-48 skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : brands.length === 0 ? (
          <div className="border border-border bg-secondary/30 py-24 text-center">
            <div className="mx-auto mb-5 h-14 w-14 rounded-full bg-secondary grid place-items-center text-muted-foreground">
              <Store className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl mb-3">No brands listed yet.</h2>
            <p className="text-sm text-muted-foreground mb-8">Be the first to open a storefront.</p>
            <Link to="/sell" className="btn-primary inline-flex justify-center">
              Open a storefront
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {brands.map((b) => {
              const products = all.filter(
                (p) =>
                  (p.brandSlug && p.brandSlug.toLowerCase() === b.slug.toLowerCase()) ||
                  (p.brand && slugify(p.brand) === b.slug.toLowerCase()) ||
                  (p.brand && p.brand.toLowerCase() === b.name.toLowerCase()),
              );
              const cover = b.bannerUrl || b.logoUrl || products[0]?.image;
              return (
                <Link
                  key={b.slug + b.name}
                  to="/brand/$slug"
                  params={{ slug: b.slug }}
                  className="group block border border-border bg-background overflow-hidden transition-shadow duration-300 hover:shadow-lg hover:shadow-foreground/[0.06]"
                >
                  {/* Cover image */}
                  <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                    {cover ? (
                      <img
                        src={cover}
                        alt={b.name}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-secondary via-muted to-background flex items-center justify-center">
                        <span className="font-display text-6xl text-muted-foreground/30">
                          {b.name[0]}
                        </span>
                      </div>
                    )}
                    {/* Initial monogram */}
                    <div className="absolute left-4 top-4 grid h-11 w-11 place-items-center bg-background font-display text-lg border border-border shadow-sm">
                      {b.name[0]}
                    </div>
                  </div>

                  {/* Brand info */}
                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="font-display text-2xl">{b.name}</div>
                      {b.verified && (
                        <BadgeCheck
                          className="h-4 w-4 text-primary shrink-0"
                          aria-label="Verified brand"
                        />
                      )}
                    </div>
                    <div className="eyebrow text-[10px] text-primary/80 mb-3">{b.location}</div>
                    <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                      {b.tagline}
                    </p>

                    {/* Stats */}
                    <div className="mt-5 grid grid-cols-3 gap-2 text-xs border-t border-border pt-4">
                      <Stat label="Products" value={String(products.length || b.productsCount || 0)} />
                      <Stat
                        label="Rating"
                        value={
                          b.rating > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              {b.rating.toFixed(1)}{" "}
                              <Star className="h-2.5 w-2.5 fill-accent text-accent" />
                            </span>
                          ) : (
                            "New"
                          )
                        }
                      />
                      <Stat label="Reviews" value={b.reviews.toLocaleString("en-ZA")} />
                    </div>

                    <div className="mt-4 inline-flex items-center gap-2 text-[11px] tracking-widest uppercase text-primary border-b border-primary/40 pb-0.5 transition-all group-hover:border-primary">
                      Visit store{" "}
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow text-[9px] mb-1">{label}</div>
      <div className="text-foreground font-medium">{value}</div>
    </div>
  );
}
