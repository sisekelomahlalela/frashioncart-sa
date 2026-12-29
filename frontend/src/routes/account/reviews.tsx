import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import { useOrders } from "@/lib/orders-store";
import { Star, Sparkles, Trash2, CheckCircle2, MessageSquarePlus, ExternalLink } from "lucide-react";
import { useState, useEffect } from "react";
import { fetchRemoteReviews, insertRemoteReview } from "@/lib/supabase/service";

export const Route = createFileRoute("/account/reviews")({
  head: () => ({ meta: [{ title: "Product Reviews — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <ReviewsPage />
    </RequireRole>
  ),
});

export type CustomerReviewItem = {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  brandName: string;
  customerId: string;
  customerName: string;
  rating: number;
  title: string;
  body: string;
  created_at: string;
  verifiedPurchase: boolean;
};

const USER_REVIEWS_STORAGE_KEY = "frashioncart.user_reviews";

function ReviewsPage() {
  const { user } = useAuth();
  const { orders } = useOrders();
  const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
  const [activeTab, setActiveTab] = useState<"submitted" | "pending">("submitted");
  const [writingProduct, setWritingProduct] = useState<{
    productId: string;
    productName: string;
    productImage: string;
    brandName: string;
  } | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(USER_REVIEWS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as CustomerReviewItem[];
        const cleaned = Array.isArray(parsed)
          ? parsed.filter(
              (r) =>
                r &&
                !r.id.startsWith("rev_seed_") &&
                r.customerId !== "cust_seed_1" &&
                r.customerName !== "Lerato Molefe",
            )
          : [];
        setReviews(cleaned);
        if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
          localStorage.setItem(USER_REVIEWS_STORAGE_KEY, JSON.stringify(cleaned));
        }
      } else {
        setReviews([]);
      }
    } catch {
      setReviews([]);
    }

    // Connect to Supabase when configured
    void fetchRemoteReviews().then((remote) => {
      if (remote && remote.length > 0) {
        setReviews((prev) => {
          const map = new Map<string, CustomerReviewItem>();
          for (const r of remote) map.set(r.id, r);
          for (const r of prev) if (!map.has(r.id)) map.set(r.id, r);
          const merged = Array.from(map.values());
          try {
            localStorage.setItem(USER_REVIEWS_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });
  }, []);

  const persistReviews = (next: CustomerReviewItem[]) => {
    setReviews(next);
    try {
      localStorage.setItem(USER_REVIEWS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("frashioncart.reviews-updated"));
    } catch (e) {
      console.error(e);
    }
  };

  if (!user) return null;

  // Filter reviews by current user
  const myReviews = reviews.filter((r) => r.customerId === user.id);

  // Find products purchased by this customer in orders
  const myOrders = orders.filter((o) => o.customerId === user.id);
  const allPurchasedItems = myOrders.flatMap((o) => o.items);

  // Items awaiting review (purchased but not yet reviewed by this user)
  const reviewedProductIds = new Set(myReviews.map((r) => r.productId));
  const pendingReviewItems = Array.from(
    new Map(
      allPurchasedItems
        .filter((item) => !reviewedProductIds.has(item.productId))
        .map((item) => [item.productId, item]),
    ).values(),
  );

  const handleStartReview = (item: {
    productId: string;
    productName: string;
    productImage: string;
    brandName: string;
  }) => {
    setWritingProduct(item);
    setRating(5);
    setTitle("");
    setBody("");
    setMessage(null);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!writingProduct) return;
    if (!title.trim() || !body.trim()) {
      setMessage({ type: "error", text: "Please enter a review headline and detailed feedback." });
      return;
    }

    setSaving(true);
    const newRev: CustomerReviewItem = {
      id: `rev_${Date.now().toString(36)}`,
      productId: writingProduct.productId,
      productName: writingProduct.productName,
      productImage: writingProduct.productImage,
      brandName: writingProduct.brandName,
      customerId: user.id,
      customerName: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
      rating,
      title: title.trim(),
      body: body.trim(),
      created_at: new Date().toISOString(),
      verifiedPurchase: true,
    };

    const next = [newRev, ...reviews];
    persistReviews(next);
    void insertRemoteReview(newRev);
    setSaving(false);
    setWritingProduct(null);
    setActiveTab("submitted");
    setMessage({
      type: "success",
      text: `Your review for "${writingProduct.productName}" has been published with Verified Buyer status!`,
    });
  };

  const handleDeleteReview = (id: string) => {
    const next = reviews.filter((r) => r.id !== id);
    persistReviews(next);
    setMessage({ type: "success", text: "Review deleted." });
  };

  return (
    <AccountLayout title="Product Reviews">
      <div className="max-w-3xl space-y-8">
        <div>
          <p className="text-sm text-muted-foreground">
            Share authentic feedback on garments and accessories you have purchased to assist fellow fashion collectors.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border gap-6 text-xs uppercase tracking-widest font-medium">
          <button
            type="button"
            onClick={() => {
              setActiveTab("submitted");
              setWritingProduct(null);
            }}
            className={`pb-3 transition-colors ${
              activeTab === "submitted"
                ? "border-b-2 border-foreground text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            My Published Reviews ({myReviews.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("pending");
              setWritingProduct(null);
            }}
            className={`pb-3 transition-colors ${
              activeTab === "pending"
                ? "border-b-2 border-foreground text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Awaiting Review ({pendingReviewItems.length})
          </button>
        </div>

        {message && (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={`p-4 text-xs flex items-center gap-2 border ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-destructive/30 bg-destructive/5 text-destructive"
            }`}
          >
            {message.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>{message.text}</span>
          </div>
        )}

        {/* Write Review Form */}
        {writingProduct && (
          <form onSubmit={handleSubmitReview} className="border border-border p-6 bg-card space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <img src={writingProduct.productImage} alt={writingProduct.productName} className="h-12 w-10 object-cover bg-muted shrink-0" />
                <div>
                  <div className="eyebrow">{writingProduct.brandName}</div>
                  <h3 className="font-display text-lg">{writingProduct.productName}</h3>
                </div>
              </div>
              <span className="eyebrow text-emerald-600">Verified Purchase</span>
            </div>

            {/* Rating Stars */}
            <div>
              <label className="eyebrow mb-2 block">Your Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    className="p-1 text-amber-500 hover:scale-110 transition-transform"
                    aria-label={`Rate ${star} star`}
                  >
                    <Star className={`h-6 w-6 ${star <= rating ? "fill-current" : "stroke-current text-muted-foreground fill-none"}`} />
                  </button>
                ))}
                <span className="text-xs text-muted-foreground ml-2">
                  {rating === 5 ? "Exceptional" : rating === 4 ? "Very Good" : rating === 3 ? "Average" : rating === 2 ? "Below Average" : "Disappointing"}
                </span>
              </div>
            </div>

            <div>
              <label className="eyebrow mb-2 block">Review Headline</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Stunning craftsmanship, fits true to size"
                className="w-full border-b border-border bg-transparent py-2 text-sm outline-none focus:border-foreground"
                required
              />
            </div>

            <div>
              <label className="eyebrow mb-2 block">Detailed Experience</label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="How was the fit, material quality, stitching, and styling? What should other shoppers know?"
                className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
                required
              />
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-border">
              <button
                type="submit"
                disabled={saving}
                className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium"
              >
                {saving ? "Publishing…" : "Publish Review"}
              </button>
              <button
                type="button"
                onClick={() => setWritingProduct(null)}
                className="border border-border px-6 py-3 text-xs uppercase tracking-widest hover:bg-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Tab 1: Published Reviews */}
        {activeTab === "submitted" && !writingProduct && (
          <div className="space-y-6">
            {myReviews.length === 0 ? (
              <div className="border border-dashed border-border px-6 py-20 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-muted-foreground" />
                <h3 className="mt-4 font-display text-3xl">No published reviews</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  You haven't written any product reviews yet. Share your experience with pieces you've acquired.
                </p>
                {pendingReviewItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("pending")}
                    className="mt-6 inline-block bg-foreground text-background px-6 py-3 text-xs uppercase tracking-widest"
                  >
                    Review Purchased Items ({pendingReviewItems.length})
                  </button>
                )}
              </div>
            ) : (
              myReviews.map((rev) => (
                <div key={rev.id} className="border border-border p-6 bg-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <img src={rev.productImage} alt={rev.productName} className="h-14 w-11 object-cover bg-muted shrink-0" />
                      <div>
                        <div className="eyebrow">{rev.brandName}</div>
                        <Link
                          to="/product/$id"
                          params={{ id: rev.productId }}
                          className="font-display text-base hover:underline inline-flex items-center gap-1"
                        >
                          {rev.productName} <ExternalLink className="h-3 w-3 text-muted-foreground" />
                        </Link>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className={`h-4 w-4 ${s <= rev.rating ? "fill-current" : "text-muted-foreground stroke-current fill-none"}`} />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        aria-label="Delete review"
                        className="p-1 text-muted-foreground hover:text-destructive transition-colors ml-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium text-sm text-foreground">{rev.title}</h4>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{rev.body}</p>
                  </div>

                  <div className="pt-2 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border">
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium">✓ Verified Purchase</span>
                    <span>Reviewed on {new Date(rev.created_at).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Awaiting Review */}
        {activeTab === "pending" && !writingProduct && (
          <div className="space-y-6">
            {pendingReviewItems.length === 0 ? (
              <div className="border border-dashed border-border px-6 py-20 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <h3 className="mt-4 font-display text-3xl">All caught up!</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  You have reviewed all your purchased items. Thank you for supporting independent South African designers!
                </p>
                <Link
                  to="/shop"
                  className="mt-6 inline-block bg-foreground text-background px-6 py-3 text-xs uppercase tracking-widest"
                >
                  Discover More Labels
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {pendingReviewItems.map((item) => (
                  <div key={item.id} className="border border-border p-5 bg-card flex flex-col justify-between space-y-4">
                    <div className="flex gap-4">
                      <img src={item.productImage} alt={item.productName} className="h-20 w-16 object-cover bg-muted shrink-0" />
                      <div className="text-xs space-y-1">
                        <div className="eyebrow">{item.brandName}</div>
                        <div className="font-medium text-sm">{item.productName}</div>
                        <div className="text-muted-foreground">{item.size ? `Size: ${item.size}` : "One Size"}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartReview(item)}
                      className="w-full inline-flex items-center justify-center gap-2 bg-foreground px-4 py-2.5 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" /> Write Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AccountLayout>
  );
}
