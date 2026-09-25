import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { categoriesForProduct, formatZAR, priceAfterDiscount } from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { useCart } from "@/lib/cart-store";
import { useWishlist } from "@/lib/wishlist-store";
import { Heart, RotateCcw, Shield, Check, Star } from "lucide-react";
import { getProductReviews, submitProductReview, type ProductReview } from "@/lib/reviews";
import { useAuth } from "@/lib/auth-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const Route = createFileRoute("/product/$id")({
  component: ProductDetail,
});

function ProductDetail() {
  const { id } = Route.useParams();
  const { all } = useProducts();
  const product = all.find((p) => p.id === id);
  const { add } = useCart();
  const { has, toggle } = useWishlist();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [size, setSize] = useState<string | undefined>(undefined);
  const [color, setColor] = useState<string | undefined>(product?.colors[0]?.name);
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const [sizeErr, setSizeErr] = useState(false);

  useEffect(() => {
    if (!product || !isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(product.id)) {
      setReviews([]);
      return;
    }
    void getProductReviews(product.id)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [product]);

  useEffect(() => {
    setSize(undefined);
    setColor(product?.colors[0]?.name);
    setSizeErr(false);
    setAdded(false);
  }, [product?.colors, product?.id]);

  if (!product) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-[1400px] px-6 py-24 text-center">
          <div className="eyebrow mb-3">404</div>
          <h1 className="font-display text-4xl">Piece not found</h1>
          <Link
            to="/shop"
            className="mt-6 inline-block border-b border-foreground pb-0.5 text-xs uppercase tracking-widest"
          >
            Back to shop
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const related = all.filter((p) => p.id !== product.id).slice(0, 4);
  const requiresSize = product.sizes.length > 1;
  const wished = has(product.id);
  const discounted = priceAfterDiscount(product);

  const addToBag = () => {
    if (pending) return;
    if (requiresSize && !size) {
      setSizeErr(true);
      return;
    }
    setSizeErr(false);
    setPending(true);
    add(product.id, { qty: 1, size, color });
    setTimeout(() => {
      setAdded(true);
      setPending(false);
      setTimeout(() => setAdded(false), 1600);
    }, 200);
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-[1400px] px-6 py-8 md:px-10">
        <nav
          className="mb-6 text-[11px] uppercase tracking-widest text-muted-foreground"
          aria-label="Breadcrumb"
        >
          <Link to="/">Home</Link> / <Link to="/shop">Shop</Link> /{" "}
          <span className="text-foreground">{product.name}</span>
        </nav>

        <div className="grid gap-10 md:grid-cols-2">
          <div className="aspect-[3/4] overflow-hidden bg-muted">
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover"
              width={900}
              height={1100}
            />
          </div>

          <div className="md:pl-6 lg:pl-12">
            <div className="eyebrow mb-3">
              <Link
                to="/brand/$slug"
                params={{ slug: product.brandSlug }}
                className="hover:text-foreground"
              >
                {product.brand}
              </Link>{" "}
              · {categoriesForProduct(product).join(", ")} · {product.gender}
            </div>
            <h1 className="font-display text-4xl md:text-5xl leading-tight">{product.name}</h1>
            <div className="mt-6 flex items-baseline gap-3">
              <div className="text-xl">{formatZAR(discounted)}</div>
              {product.discountPct ? (
                <>
                  <div className="text-sm text-muted-foreground line-through">
                    {formatZAR(product.price)}
                  </div>
                  <div className="bg-foreground px-2 py-0.5 text-[10px] uppercase tracking-widest text-background">
                    −{product.discountPct}%
                  </div>
                </>
              ) : null}
            </div>

            <p className="mt-8 text-sm leading-relaxed text-muted-foreground max-w-md">
              {product.description}
            </p>

            {product.colors.length > 0 && (
              <div className="mt-8">
                <div className="eyebrow mb-3">Colour · {color}</div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setColor(c.name)}
                      aria-label={c.name}
                      className={`flex items-center gap-2 border px-2.5 py-1.5 text-[11px] uppercase tracking-widest ${color === c.name ? "border-foreground" : "border-border"}`}
                    >
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-full border border-border"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                      {color === c.name && <Check className="h-3 w-3" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8">
              <div className="flex items-center justify-between mb-3">
                <div className="eyebrow">
                  Size {requiresSize && <span className="text-destructive">*</span>}
                </div>
                <button
                  disabled
                  className="text-[11px] uppercase tracking-widest underline underline-offset-4 opacity-50 cursor-not-allowed"
                >
                  Size guide
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSize(s);
                      setSizeErr(false);
                    }}
                    className={`border py-3 text-sm ${size === s ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {sizeErr && (
                <div className="mt-2 text-xs text-destructive">Please select a size.</div>
              )}
            </div>

            <div className="mt-8 flex gap-3">
              <button
                onClick={addToBag}
                disabled={pending}
                className="flex-1 bg-foreground py-4 text-[11px] tracking-[0.2em] uppercase text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {added ? "Added to bag" : pending ? "Adding…" : "Add to bag"}
              </button>
              <button
                aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                onClick={() => toggle(product.id)}
                className={`border p-4 hover:border-foreground ${wished ? "border-foreground" : "border-border"}`}
              >
                <Heart className={`h-4 w-4 ${wished ? "fill-foreground" : ""}`} />
              </button>
            </div>

            <div className="mt-4 text-xs text-muted-foreground">
              {product.stock === 0
                ? "Out of stock"
                : product.stock > 5
                  ? "In stock"
                  : `Only ${product.stock} left`}
            </div>

            <div className="mt-10 space-y-3 border-t border-border pt-6 text-sm">
              <div className="flex items-center gap-3">
                <RotateCcw className="h-4 w-4" /> 14-day returns via seller
              </div>
              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4" /> FrashionCart buyer protection
              </div>
            </div>
          </div>
        </div>

        <section className="mt-32 border-t border-border pt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="eyebrow mb-3">Customer reviews</div>
              <h2 className="font-display text-3xl md:text-4xl">Real opinions from shoppers.</h2>
            </div>
            <div className="text-sm text-muted-foreground">
              {reviews.length} review{reviews.length === 1 ? "" : "s"}
            </div>
          </div>
          <div className="mt-10 grid gap-10 md:grid-cols-[1fr_320px]">
            <div className="space-y-6">
              {reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No reviews yet. Be the first to share your experience.
                </p>
              ) : (
                reviews.map((review) => (
                  <article key={review.id} className="border-b border-border pb-6">
                    <div className="flex gap-1" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className={`h-3.5 w-3.5 ${index < review.rating ? "fill-foreground" : "text-muted-foreground"}`}
                        />
                      ))}
                    </div>
                    {review.title && <h3 className="mt-3 font-medium">{review.title}</h3>}
                    {review.body && (
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {review.body}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>
            <form
              className="border border-border p-6"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!user) {
                  setReviewMessage("Please sign in to leave a review.");
                  return;
                }
                if (!/^[0-9a-f-]{36}$/i.test(product.id)) {
                  setReviewMessage(
                    "Reviews are available once this product is connected to the catalog.",
                  );
                  return;
                }
                try {
                  const review = await submitProductReview({
                    productId: product.id,
                    customerId: user.id,
                    rating: reviewRating,
                    body: reviewBody.trim() || null,
                  });
                  setReviews((current) => [review, ...current]);
                  setReviewBody("");
                  setReviewMessage("Your review has been published.");
                } catch {
                  setReviewMessage("We could not publish your review. Please try again.");
                }
              }}
            >
              <div className="eyebrow mb-4">Write a review</div>
              <label className="text-sm" htmlFor="review-rating">
                Rating
              </label>
              <select
                id="review-rating"
                value={reviewRating}
                onChange={(event) => setReviewRating(Number(event.target.value))}
                className="mt-2 w-full border-b border-border bg-transparent py-2 text-sm outline-none"
              >
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} star{rating === 1 ? "" : "s"}
                  </option>
                ))}
              </select>
              <label className="mt-5 block text-sm" htmlFor="review-body">
                Comment
              </label>
              <textarea
                id="review-body"
                value={reviewBody}
                onChange={(event) => setReviewBody(event.target.value)}
                maxLength={1000}
                rows={5}
                className="mt-2 w-full resize-none border border-border bg-transparent p-3 text-sm outline-none"
                placeholder="Share your experience"
              />
              <button className="mt-4 w-full bg-foreground py-3 text-[11px] uppercase tracking-widest text-background">
                Publish review
              </button>
              {reviewMessage && (
                <p className="mt-3 text-xs text-muted-foreground">{reviewMessage}</p>
              )}
            </form>
          </div>
        </section>

        <section className="mt-32">
          <div className="mb-10 flex items-end justify-between">
            <h2 className="font-display text-3xl md:text-4xl">You may also like.</h2>
            <Link
              to="/shop"
              className="text-[11px] tracking-[0.2em] uppercase border-b border-foreground pb-0.5"
            >
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
