import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { categoriesForProduct, formatZAR, priceAfterDiscount, PRODUCTS } from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { useCart } from "@/lib/cart-store";
import { useWishlist } from "@/lib/wishlist-store";
import { Heart, RotateCcw, Shield, Check, Star, ChevronLeft, Truck, MessageSquare } from "lucide-react";
import { getProductReviews, submitProductReview, type ProductReview } from "@/lib/reviews";
import { useAuth } from "@/lib/auth-store";
import { useMessaging } from "@/lib/messaging-store";

export const Route = createFileRoute("/product/$id")({
  head: ({ params }) => {
    const product = PRODUCTS.find((p) => p.id === params.id);
    const title = product
      ? `${product.name} by ${product.brand} — FrashionCart S.A.`
      : "Luxury Designer Piece — FrashionCart S.A.";
    const desc = product
      ? `${product.description} Handcrafted luxury fashion from South African atelier ${product.brand}. Available on FrashionCart S.A. for R${product.price} with secure delivery across South Africa.`
      : "Discover independent South African fashion designers on FrashionCart S.A.";
    const img = product?.image?.startsWith("http")
      ? product.image
      : `https://frashioncart.com${product?.image || "/images/brand-logo-full.jpg"}`;

    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        { property: "og:url", content: `https://frashioncart.com/product/${params.id}` },
        { property: "og:image", content: img },
        { property: "og:locale", content: "en_ZA" },
        ...(product
          ? [
              { property: "product:price:amount", content: String(product.price) },
              { property: "product:price:currency", content: "ZAR" },
              { property: "product:brand", content: product.brand },
              { property: "product:availability", content: "in stock" },
              { property: "product:condition", content: "new" },
            ]
          : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "twitter:image", content: img },
      ],
      links: [
        { rel: "canonical", href: `https://frashioncart.com/product/${params.id}` },
      ],
    };
  },
  component: ProductDetail,
});

function ProductDetail() {
  const { id } = Route.useParams();
  const { all } = useProducts();
  const product = all.find((p) => p.id === id);
  const { add } = useCart();
  const { has, toggle } = useWishlist();
  const { user } = useAuth();
  const { sendDirectMessage } = useMessaging();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [size, setSize] = useState<string | undefined>(undefined);
  const [color, setColor] = useState<string | undefined>(product?.colors[0]?.name);
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const [sizeErr, setSizeErr] = useState(false);
  const [msgModalOpen, setMsgModalOpen] = useState(false);
  const [msgBody, setMsgBody] = useState("");
  const [msgStatus, setMsgStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!product) {
      setReviews([]);
      return;
    }
    const refresh = () => {
      void getProductReviews(product.id)
        .then(setReviews)
        .catch(() => setReviews([]));
    };
    refresh();
    window.addEventListener("frashioncart.reviews-updated", refresh);
    return () => window.removeEventListener("frashioncart.reviews-updated", refresh);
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
        <div className="mx-auto max-w-[1440px] px-6 py-24 text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Heart className="h-6 w-6" />
          </div>
          <div className="eyebrow mb-3">404</div>
          <h1 className="font-display mb-4 text-4xl">Piece not found.</h1>
          <p className="mb-8 text-sm text-muted-foreground">
            This piece may no longer be available in the local catalogue.
          </p>
          <Link to="/shop" className="btn-primary inline-flex">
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
  const hasDiscount = product.discountPct && product.discountPct > 0;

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
      setTimeout(() => setAdded(false), 2000);
    }, 200);
  };

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : (product.rating ?? 0);

  const productSchema = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    image: product.image,
    description: product.description,
    sku: `FC-SKU-${product.id}`,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    offers: {
      "@type": "Offer",
      priceCurrency: "ZAR",
      price: discounted,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `https://frashioncart.com/product/${product.id}`,
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        name: product.brand,
      },
    },
    ...(avgRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: avgRating.toFixed(1),
            reviewCount: reviews.length || 1,
          },
        }
      : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://frashioncart.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Shop",
        item: "https://frashioncart.com/shop",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `https://frashioncart.com/product/${product.id}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <SiteHeader />
      <div className="mx-auto max-w-[1440px] px-6 py-8 md:px-10">
        {/* Breadcrumb */}
        <nav
          className="mb-8 flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground"
          aria-label="Breadcrumb"
        >
          <Link to="/" className="hover:text-primary transition-colors flex items-center gap-1">
            <ChevronLeft className="h-3 w-3" /> Home
          </Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-primary transition-colors">
            Shop
          </Link>
          <span>/</span>
          <span className="text-foreground">{product.name}</span>
        </nav>

        {/* Main product grid */}
        <div className="grid gap-10 md:grid-cols-2 lg:gap-16">
          {/* Product image */}
          <div className="aspect-[3/4] overflow-hidden bg-muted relative group">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                width={900}
                height={1100}
              />
            ) : (
              <div className="grid h-full place-items-center bg-secondary font-display text-7xl text-muted-foreground">
                {product.name.slice(0, 1)}
              </div>
            )}
            {/* Badges overlay */}
            <div className="absolute left-4 top-4 flex flex-col gap-1.5">
              {product.isNew && <span className="badge badge-primary">New arrival</span>}
              {product.trending && <span className="badge badge-ink">Trending</span>}
              {hasDiscount && (
                <span className="badge badge-accent text-ink">−{product.discountPct}%</span>
              )}
            </div>
          </div>

          {/* Product info */}
          <div className="md:pl-4 lg:pl-8">
            {/* Brand + categories */}
            <div className="eyebrow mb-3">
              {product.brandSlug ? (
                <Link
                  to="/brand/$slug"
                  params={{ slug: product.brandSlug }}
                  className="text-primary hover:text-primary/70 transition-colors"
                >
                  {product.brand}
                </Link>
              ) : (
                <span className="text-primary">{product.brand}</span>
              )}
              {" · "}
              {categoriesForProduct(product).join(", ")} · {product.gender}
            </div>

            {/* Name */}
            <h1 className="font-display text-4xl md:text-5xl leading-tight">{product.name}</h1>

            {/* Rating summary */}
            {avgRating > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < Math.round(avgRating) ? "fill-accent text-accent" : "text-border"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-muted-foreground">
                  {avgRating.toFixed(1)} ({reviews.length > 0 ? reviews.length : "no"} review
                  {reviews.length !== 1 ? "s" : ""})
                </span>
              </div>
            )}

            {/* Price */}
            <div className="mt-6 flex items-baseline gap-3">
              <div className="text-2xl font-medium">{formatZAR(discounted)}</div>
              {hasDiscount && (
                <>
                  <div className="text-sm text-muted-foreground line-through">
                    {formatZAR(product.price)}
                  </div>
                  <div className="badge badge-accent text-ink">−{product.discountPct}%</div>
                </>
              )}
            </div>

            {/* Description */}
            <p className="mt-7 text-sm leading-relaxed text-muted-foreground max-w-md">
              {product.description}
            </p>

            {/* Colour selector */}
            {product.colors.length > 0 && (
              <div className="mt-8">
                <div className="eyebrow mb-3">
                  Colour
                  {color && (
                    <span className="ml-2 normal-case tracking-normal text-foreground font-sans text-xs">
                      · {color}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setColor(c.name)}
                      aria-label={c.name}
                      className={`flex items-center gap-2 border px-2.5 py-1.5 text-[11px] uppercase tracking-widest transition-all ${
                        color === c.name
                          ? "border-primary text-primary bg-primary/5"
                          : "border-border hover:border-foreground/50"
                      }`}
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

            {/* Size selector */}
            <div className="mt-8">
              <div className="flex items-center justify-between mb-3">
                <div className="eyebrow">
                  Size {requiresSize && <span className="text-destructive">*</span>}
                </div>
                <button
                  disabled
                  className="text-[11px] uppercase tracking-widest text-muted-foreground underline underline-offset-4 opacity-50 cursor-not-allowed"
                >
                  Size guide
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSize(s);
                      setSizeErr(false);
                    }}
                    className={`border py-3 text-sm transition-all ${
                      size === s
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-foreground/50"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {sizeErr && (
                <p className="mt-2 text-xs text-destructive">Please select a size to continue.</p>
              )}
            </div>

            {/* Stock indicator */}
            <div className="mt-4 flex items-center gap-2 text-xs">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  product.stock === 0
                    ? "bg-destructive"
                    : product.stock <= 5
                      ? "bg-amber-500"
                      : "bg-green-500"
                }`}
              />
              <span className="text-muted-foreground">
                {product.stock === 0
                  ? "Out of stock"
                  : product.stock > 5
                    ? "In stock"
                    : `Only ${product.stock} left`}
              </span>
            </div>

            {/* Add to bag + wishlist */}
            <div className="mt-7 flex gap-3">
              <button
                onClick={addToBag}
                disabled={pending || product.stock === 0}
                className={`flex-1 py-4 text-[11px] tracking-[0.2em] uppercase font-medium transition-all ${
                  added
                    ? "bg-primary/80 text-primary-foreground"
                    : product.stock === 0
                      ? "bg-muted text-muted-foreground cursor-not-allowed"
                      : "bg-primary text-primary-foreground hover:opacity-88 disabled:opacity-50 disabled:cursor-not-allowed"
                }`}
              >
                {added
                  ? "✓ Added to bag"
                  : pending
                    ? "Adding…"
                    : product.stock === 0
                      ? "Sold out"
                      : "Add to bag"}
              </button>
              <button
                aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                onClick={() => toggle(product.id)}
                className={`border p-4 transition-all ${
                  wished
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border hover:border-foreground/50"
                }`}
              >
                <Heart className={`h-4 w-4 ${wished ? "fill-primary" : ""}`} />
              </button>
              <button
                type="button"
                aria-label="Message seller"
                onClick={() => {
                  setMsgStatus(null);
                  setMsgModalOpen((v) => !v);
                }}
                className="border border-border px-4 py-4 text-xs uppercase tracking-widest hover:border-foreground/50 flex items-center gap-1.5"
              >
                <MessageSquare className="h-4 w-4" />
                <span className="hidden sm:inline">Ask Seller</span>
              </button>
            </div>

            {msgModalOpen && (
              <div className="mt-4 border border-border bg-secondary/20 p-4 space-y-3">
                <div className="text-xs font-medium uppercase tracking-widest">
                  Message {product.brand}
                </div>
                {!user ? (
                  <p className="text-xs text-muted-foreground">
                    Please{" "}
                    <Link to="/login" className="underline text-foreground">
                      sign in
                    </Link>{" "}
                    to message the seller about sizing, fabric, or custom lead times.
                  </p>
                ) : (
                  <>
                    <textarea
                      rows={3}
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder={`Ask ${product.brand} about "${product.name}"...`}
                      className="field-input w-full"
                    />
                    {msgStatus && <p className="text-xs text-primary">{msgStatus}</p>}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setMsgModalOpen(false)}
                        className="border border-border px-3 py-1.5 text-xs uppercase tracking-widest"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const sellerId =
                            (product as typeof product & { ownerId?: string }).ownerId ||
                            product.brandSlug ||
                            product.brand;
                          const r = await sendDirectMessage({
                            sellerId,
                            sellerName: product.brand,
                            brandSlug: product.brandSlug,
                            productId: product.id,
                            productTitle: product.name,
                            subject: `Question on ${product.name}`,
                            body: msgBody,
                          });
                          if (r.ok) {
                            setMsgBody("");
                            setMsgStatus(
                              "Message sent! View replies in Account -> Support & Messages.",
                            );
                          } else {
                            setMsgStatus(r.error);
                          }
                        }}
                        className="btn-primary px-4 py-1.5 text-xs"
                      >
                        Send Message
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Trust signals */}
            <div className="mt-8 grid grid-cols-1 gap-3 border border-border bg-secondary/30 p-4 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>14-day returns via seller</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <Shield className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Buyer protection</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <Truck className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>3–5 day delivery</span>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews */}
        <section className="mt-24 border-t border-border pt-12">
          <div className="flex items-end justify-between gap-4 mb-10">
            <div>
              <div className="eyebrow mb-3">Customer reviews</div>
              <h2 className="font-display text-3xl md:text-4xl">Real opinions from shoppers.</h2>
            </div>
            {reviews.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < Math.round(avgRating) ? "fill-accent text-accent" : "text-border"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm text-muted-foreground">
                  {avgRating.toFixed(1)} · {reviews.length} review{reviews.length !== 1 ? "s" : ""}
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-10 md:grid-cols-[1fr_320px]">
            {/* Review list */}
            <div className="space-y-6">
              {reviews.length === 0 ? (
                <div className="py-10 text-center border border-border bg-secondary/30">
                  <Star className="h-8 w-8 mx-auto text-muted-foreground/40 mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No reviews yet. Be the first to share your experience.
                  </p>
                </div>
              ) : (
                reviews.map((review) => (
                  <article key={review.id} className="border-b border-border pb-6">
                    <div
                      className="flex gap-0.5 mb-3"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < review.rating ? "fill-accent text-accent" : "text-border"
                          }`}
                        />
                      ))}
                    </div>
                    {review.title && <h3 className="font-medium mb-1.5">{review.title}</h3>}
                    {review.body && (
                      <p className="text-sm leading-relaxed text-muted-foreground">{review.body}</p>
                    )}
                  </article>
                ))
              )}
            </div>

            {/* Write review form */}
            <form
              className="border border-border p-6 self-start"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!user) {
                  setReviewMessage("Please sign in to leave a review.");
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
              <div className="eyebrow mb-5">Write a review</div>

              {/* Star rating picker */}
              <div className="mb-4">
                <div className="text-xs text-muted-foreground mb-2">Your rating</div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReviewRating(r)}
                      className="p-0.5 transition-transform hover:scale-110"
                      aria-label={`${r} star${r !== 1 ? "s" : ""}`}
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          r <= reviewRating ? "fill-accent text-accent" : "text-border"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {reviewRating} star{reviewRating !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>

              <label className="block text-xs text-muted-foreground mb-2" htmlFor="review-body">
                Comment (optional)
              </label>
              <textarea
                id="review-body"
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                maxLength={1000}
                rows={4}
                className="w-full resize-none border border-border bg-transparent p-3 text-sm outline-none focus:border-primary transition-colors"
                placeholder="Share your experience with this piece…"
              />
              <button type="submit" className="btn-primary w-full mt-4 justify-center">
                Publish review
              </button>
              {reviewMessage && (
                <p
                  className={`mt-3 text-xs ${reviewMessage.includes("published") ? "text-primary" : "text-muted-foreground"}`}
                >
                  {reviewMessage}
                </p>
              )}
            </form>
          </div>
        </section>

        {/* You may also like */}
        {related.length > 0 && (
          <section className="mt-24">
            <div className="mb-10 flex items-end justify-between">
              <h2 className="font-display text-3xl md:text-4xl">You may also like.</h2>
              <Link to="/shop" className="text-link hidden md:inline-flex items-center gap-2">
                View all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}
