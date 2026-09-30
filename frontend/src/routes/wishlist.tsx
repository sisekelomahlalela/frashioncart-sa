import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { useWishlist } from "@/lib/wishlist-store";
import { useProducts } from "@/lib/products-store";
import { Heart, ShoppingBag } from "lucide-react";
import { RequireRole } from "@/components/require-role";

export const Route = createFileRoute("/wishlist")({
  head: () => ({ meta: [{ title: "Wishlist — FrashionCart S.A" }] }),
  component: WishlistPage,
});

function WishlistPage() {
  const { ids } = useWishlist();
  const { all } = useProducts();
  const items = all.filter((p) => ids.includes(p.id));

  return (
    <RequireRole roles={["customer", "seller", "admin"]}>
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-[1440px] px-6 py-12 md:px-10">
          <div className="eyebrow mb-3">Loved</div>
          <div className="mb-10 flex items-end justify-between gap-4">
            <h1 className="font-display text-5xl md:text-6xl">
              Wishlist{" "}
              {items.length > 0 && (
                <span className="text-muted-foreground text-4xl md:text-5xl">({items.length})</span>
              )}
            </h1>
            {items.length > 0 && (
              <Link to="/shop" className="text-link hidden md:inline-flex items-center gap-2">
                Continue shopping
              </Link>
            )}
          </div>

          {items.length === 0 ? (
            <div className="border border-border bg-secondary/30 py-24 text-center">
              <div className="mx-auto mb-5 h-14 w-14 rounded-full bg-secondary grid place-items-center text-muted-foreground">
                <Heart className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl mb-3">Your wishlist is empty.</h2>
              <p className="text-sm text-muted-foreground mb-8 max-w-xs mx-auto">
                Save pieces you love and come back to them any time.
              </p>
              <Link to="/shop" className="btn-primary inline-flex justify-center">
                <ShoppingBag className="h-4 w-4" />
                Discover pieces
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
        <SiteFooter />
      </div>
    </RequireRole>
  );
}
