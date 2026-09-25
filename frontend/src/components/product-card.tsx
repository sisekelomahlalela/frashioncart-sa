import { Link } from "@tanstack/react-router";
import { Heart, Eye, Star } from "lucide-react";
import { formatZAR, priceAfterDiscount, type Product } from "@/lib/mock-data";
import { useWishlist } from "@/lib/wishlist-store";
import { useState } from "react";
import { QuickView } from "./quick-view";

export function ProductCard({
  product,
  showSizes = false,
}: {
  product: Product;
  showSizes?: boolean;
}) {
  const { has, toggle } = useWishlist();
  const [quickOpen, setQuickOpen] = useState(false);
  const wished = has(product.id);
  const discounted = priceAfterDiscount(product);
  const hasDiscount = product.discountPct && product.discountPct > 0;
  const lowStock = product.stock > 0 && product.stock <= 5;
  const outOfStock = product.stock === 0;

  return (
    <>
      <div className="group block">
        <Link
          to="/product/$id"
          params={{ id: product.id }}
          className={`relative block aspect-[3/4] overflow-hidden bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${
            outOfStock ? "opacity-70" : ""
          }`}
        >
          {/* Product image */}
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />

          {/* Gradient overlay on hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/30 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

          {/* Badges — top left */}
          <div className="absolute left-2.5 top-2.5 flex flex-col gap-1.5">
            {product.isNew && (
              <span className="badge badge-primary">New</span>
            )}
            {product.trending && !product.isNew && (
              <span className="badge badge-ink">Trending</span>
            )}
            {hasDiscount && (
              <span className="badge badge-accent text-ink">−{product.discountPct}%</span>
            )}
            {outOfStock && (
              <span className="badge badge-muted">Sold out</span>
            )}
          </div>

          {/* Wishlist button — top right */}
          <button
            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            onClick={(e) => {
              e.preventDefault();
              toggle(product.id);
            }}
            className={`absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-sm transition-all duration-200 ${
              wished
                ? "bg-primary text-primary-foreground shadow-md"
                : "bg-background/90 text-foreground hover:bg-background shadow-sm backdrop-blur-sm"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${wished ? "fill-current" : ""}`} />
          </button>

          {/* Low stock indicator */}
          {lowStock && !outOfStock && (
            <div className="absolute bottom-2.5 left-2.5 badge bg-background/90 text-foreground backdrop-blur-sm shadow-sm transition-opacity duration-300 group-hover:opacity-0">
              Only {product.stock} left
            </div>
          )}

          {/* Quick view — hover overlay */}
          <div className="absolute inset-x-0 bottom-0 translate-y-full transition-transform duration-300 ease-out group-hover:translate-y-0">
            <button
              onClick={(e) => {
                e.preventDefault();
                setQuickOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 bg-background/96 py-3 text-[11px] tracking-[0.18em] uppercase font-medium backdrop-blur-sm hover:bg-background transition-colors"
              aria-label={`Quick view ${product.name}`}
            >
              <Eye className="h-3.5 w-3.5" /> Quick view
            </button>
          </div>
        </Link>

        {/* Product info */}
        <div className="mt-3.5 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {/* Brand */}
            <Link
              to="/brand/$slug"
              params={{ slug: product.brandSlug }}
              className="text-[10px] uppercase tracking-widest font-medium text-primary hover:text-primary/70 transition-colors truncate block"
            >
              {product.brand}
            </Link>

            {/* Product name */}
            <div className="mt-1 text-sm leading-snug truncate text-foreground">
              {product.name}
            </div>

            {/* Rating */}
            {product.rating && product.rating > 0 && (
              <div className="mt-1.5 flex items-center gap-1">
                <Star className="h-2.5 w-2.5 fill-accent text-accent" />
                <span className="text-[10px] text-muted-foreground">{product.rating.toFixed(1)}</span>
              </div>
            )}

            {/* Color swatches */}
            {product.colors.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5" aria-label="Available colours">
                {product.colors.slice(0, 5).map((c, i) => (
                  <span
                    key={i}
                    title={c.name}
                    className="inline-block h-3 w-3 rounded-full border border-border shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                {product.colors.length > 5 && (
                  <span className="text-[10px] text-muted-foreground">
                    +{product.colors.length - 5}
                  </span>
                )}
              </div>
            )}

            {/* Sizes */}
            {showSizes && product.sizes.length > 0 && (
              <div
                className="mt-2 flex flex-wrap gap-1"
                aria-label={`Available sizes: ${product.sizes.join(", ")}`}
              >
                {product.sizes.map((size) => (
                  <span
                    key={size}
                    className="border border-border/80 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground"
                  >
                    {size}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Price */}
          <div className="shrink-0 text-right">
            <div className={`text-sm font-medium ${outOfStock ? "text-muted-foreground" : "text-foreground"}`}>
              {formatZAR(discounted)}
            </div>
            {hasDiscount && (
              <div className="text-[11px] text-muted-foreground line-through mt-0.5">
                {formatZAR(product.price)}
              </div>
            )}
          </div>
        </div>
      </div>

      <QuickView product={product} open={quickOpen} onClose={() => setQuickOpen(false)} />
    </>
  );
}
