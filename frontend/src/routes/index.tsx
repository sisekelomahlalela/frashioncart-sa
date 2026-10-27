import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { useProducts } from "@/lib/products-store";
import { useEffect, useMemo, useState } from "react";
import { searchLocalProducts } from "@/lib/catalog-search";
import { formatZAR, priceAfterDiscount, type Product } from "@/lib/mock-data";
import heroImg from "@/assets/hero.jpg";
import brand1 from "@/assets/brand1.jpg";
import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";
import p6 from "@/assets/p6.jpg";
import {
  ArrowRight,
  ArrowUpRight,
  LoaderCircle,
  Search,
  Sparkles,
  Star,
  WandSparkles,
  Clock,
  X,
  BookOpen,
} from "lucide-react";
import { useBrandStories, type BrandStory } from "@/lib/brand-stories-store";
import { slugify } from "@/lib/brands";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FrashionCart S.A — Independent South African Fashion Brands, Curated" },
      {
        name: "description",
        content:
          "South Africa's premier luxury multi-vendor marketplace. Discover independent South African designers across womenswear, menswear, kidswear, sports kits, and footwear.",
      },
      { property: "og:title", content: "FrashionCart S.A — Independent South African Fashion Brands, Curated" },
      {
        property: "og:description",
        content:
          "Discover independent South African fashion designers across womenswear, menswear, footwear, and sports kits.",
      },
      { property: "og:url", content: "https://frashioncart.com" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      { property: "og:locale", content: "en_ZA" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "FrashionCart S.A — Independent South African Fashion Brands, Curated" },
      { name: "twitter:description", content: "Curated multi-vendor fashion marketplace connecting independent South African designers." },
      { name: "twitter:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
    ],
    links: [
      { rel: "canonical", href: "https://frashioncart.com" },
    ],
  }),
  component: Landing,
});

const prompts = [
  "find your next style",
  "discover independent designers",
  "explore South African fashion",
  "what are you looking for?",
  "search the local collection",
];

const categories = [
  { title: "Women", note: "Quiet confidence", image: p1, hash: "women" },
  { title: "Men", note: "Modern tailoring", image: p2, hash: "men" },
  { title: "Unisex", note: "Made for expression", image: p6, hash: "unisex" },
  { title: "Kids", note: "Everyday, made playful", image: p1, hash: "kids" },
  { title: "Footwear", note: "Step into something new", image: p6, hash: "footwear" },
  { title: "Accessories", note: "The finishing touch", image: p4, hash: "" },
  { title: "Sports Kits", note: "Made to move", image: p2, hash: "sports-kits" },
];

const heroCategories = [
  { title: "Women", hash: "women" },
  { title: "Men", hash: "men" },
  { title: "Kids", hash: "kids" },
  { title: "Sports", hash: "sports-kits" },
];

/** Attach IntersectionObserver to trigger scroll-reveal on elements */
function useReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    const els = document.querySelectorAll(".reveal");
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  });
}

function Landing() {
  const { all } = useProducts();
  const { publishedStories } = useBrandStories();
  const [activeStory, setActiveStory] = useState<BrandStory | null>(null);
  const [promptIndex, setPromptIndex] = useState(0);
  const [question, setQuestion] = useState("");
  const [searchProducts, setSearchProducts] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [submitVersion, setSubmitVersion] = useState(0);
  useReveal();

  useEffect(() => {
    const id = window.setInterval(() => setPromptIndex((v) => (v + 1) % prompts.length), 3600);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const query = question.trim();
    if (query.length < 2) {
      setSearchProducts([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    const timeoutId = window.setTimeout(
      () => {
        setSearchProducts(searchLocalProducts(all, query));
        setSearchLoading(false);
      },
      submitVersion ? 0 : 180,
    );
    return () => window.clearTimeout(timeoutId);
  }, [all, question, submitVersion]);

  const featuredPieces = useMemo(() => all.slice(0, 4), [all]);
  const labels = useMemo(() => Array.from(new Set(all.map((p) => p.brand))), [all]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader />
      <main>
        {/* ── HERO ── */}
        <section className="pointer-events-none relative mx-auto max-w-[1540px] px-4 pt-4 md:px-8 md:pt-6">
          <div className="relative isolate min-h-[560px] overflow-hidden sm:min-h-[620px] md:min-h-[680px]">
            <Link
              to="/shop"
              aria-label="Shop the FrashionCart collection"
              className="pointer-events-auto absolute inset-0 z-0 block"
            >
              <img
                src={heroImg}
                alt="FrashionCart fashion collection"
                className="h-full w-full object-cover object-center transition-transform duration-[2s] hover:scale-[1.03]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10 md:bg-gradient-to-r md:from-black/75 md:via-black/35 md:to-black/10"
              />
            </Link>
            <div className="pointer-events-none relative z-10 flex min-h-[560px] flex-col justify-between p-6 text-background sm:min-h-[620px] sm:p-10 md:min-h-[680px] md:p-14">
              <div className="eyebrow text-background/55">
                A digital fashion destination · South Africa
              </div>
              <div className="my-auto max-w-2xl py-12 md:py-0">
                <h1 className="font-display text-5xl leading-[.92] tracking-[-0.04em] sm:text-6xl lg:text-[5.8rem]">
                  Elevate
                  <br />
                  Your Style.
                </h1>
                <p className="mt-7 max-w-sm text-sm leading-7 text-background/65 md:text-[0.95rem]">
                  Discover independent style, everyday essentials, and sports kits made to move.
                </p>
                <Link
                  to="/shop"
                  className="pointer-events-auto mt-7 inline-flex items-center gap-3 border-b border-background/60 pb-1.5 text-[11px] uppercase tracking-[.22em] transition-all hover:gap-4 hover:border-background"
                >
                  Shop now <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <nav
                  aria-label="Shop categories"
                  className="pointer-events-auto mt-6 flex flex-wrap gap-2"
                >
                  {heroCategories.map((category) => (
                    <Link
                      key={category.hash}
                      to="/shop"
                      hash={category.hash}
                      className="border border-background/45 bg-black/15 px-3 py-2 text-[10px] uppercase tracking-[.15em] text-background backdrop-blur-sm transition-colors hover:bg-background hover:text-foreground"
                    >
                      {category.title}
                    </Link>
                  ))}
                </nav>
              </div>
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[.18em] text-background/40">
                <span className="h-px w-10 bg-background/35" /> Scroll to discover
              </div>
            </div>
          </div>
        </section>

        {/* ── SCROLLING BRAND STRIP ── */}
        {labels.length > 0 && (
          <div className="overflow-hidden border-b border-border py-4 bg-secondary/50">
            <div className="marquee flex w-max gap-12 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              {[...labels, ...labels].map((l, i) => (
                <span key={i} className="shrink-0 flex items-center gap-3">
                  <span className="h-1 w-1 rounded-full bg-primary/40 inline-block" />
                  {l}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── CATEGORY CARDS ── */}
        <section className="border-y border-border py-10 md:py-14">
          <div className="mx-auto max-w-[1540px] px-4 md:px-8">
            <div className="mb-6 flex items-end justify-between reveal">
              <div>
                <div className="eyebrow mb-2">Find your perspective</div>
                <h2 className="font-display text-4xl md:text-5xl">Shop by category.</h2>
              </div>
              <Link to="/shop" className="hidden text-link md:inline-flex items-center gap-2">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
          <div className="flex gap-3 overflow-x-auto px-4 pb-2 md:gap-4 md:px-8 [scrollbar-width:none]">
            {categories.map((cat, i) => (
              <Link
                key={cat.title}
                to="/shop"
                hash={cat.hash || undefined}
                className={`group relative block h-[230px] min-w-[160px] overflow-hidden sm:h-[300px] sm:min-w-[210px] md:h-[320px] md:min-w-[200px] lg:h-[360px] lg:min-w-[180px] xl:min-w-[190px] reveal reveal-delay-${i + 1}`}
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/75 via-foreground/10 to-transparent" />
                <div className="absolute inset-0 bg-primary/0 transition-colors duration-500 group-hover:bg-primary/10" />
                <div className="absolute bottom-0 left-0 p-4 text-background sm:p-5">
                  <div className="eyebrow mb-2 text-background/60">{cat.note}</div>
                  <h3 className="font-display text-3xl transition-transform duration-300 group-hover:-translate-y-1 sm:text-4xl">
                    {cat.title}
                  </h3>
                  <span className="mt-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.18em] opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-1">
                    Explore <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── LOCAL COLLECTION SEARCH ── */}
        <section id="discover" className="scroll-mt-20 px-4 py-16 md:px-8 md:py-28">
          <div className="mx-auto max-w-[1280px]">
            <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end reveal">
              <div>
                <div className="eyebrow mb-3">Discover the collection</div>
                <h2 className="font-display text-5xl leading-none md:text-6xl">
                  Find your next piece.
                </h2>
              </div>
              <p className="max-w-xs text-sm leading-6 text-muted-foreground">
                Search designer pieces, artisanal garments, and footwear across South Africa.
              </p>
            </div>

            <div className="reveal reveal-delay-1 border border-border bg-secondary/40 p-3 shadow-lg shadow-foreground/[0.04] md:p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmitVersion((version) => version + 1);
                }}
                className="flex items-center gap-3 border-b border-border bg-background px-4 py-3 md:px-5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <WandSparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <label htmlFor="fashion-search" className="sr-only">
                    Search the catalogue
                  </label>
                  <input
                    id="fashion-search"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={prompts[promptIndex]}
                    className="w-full bg-transparent py-2 text-base outline-none placeholder:text-foreground/55 md:text-lg"
                  />
                </div>
                <button
                  type="submit"
                  aria-label="Search the catalogue"
                  disabled={searchLoading || question.trim().length < 2}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {searchLoading ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </button>
              </form>

              <div className="flex flex-col gap-4 px-2 pb-2 pt-4 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap gap-2">
                  {[
                    "Wedding guest dressing",
                    "Minimalist styles",
                    "A summer evening",
                    "Build an outfit",
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setQuestion(item);
                        setSubmitVersion((version) => version + 1);
                      }}
                      className="border border-border/70 px-3 py-1.5 text-[10px] uppercase tracking-[.15em] transition-all hover:border-primary hover:text-primary hover:bg-primary/5"
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.16em] text-muted-foreground">
                  <WandSparkles className="h-3.5 w-3.5 text-primary" /> South African catalogue
                </div>
              </div>

              {question.trim().length >= 2 && (
                <div aria-live="polite" className="mx-2 mt-1 border-t border-border px-2 py-5">
                  {searchLoading && (
                    <div className="flex items-center gap-2 py-5 text-sm text-muted-foreground">
                      <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
                      Searching the catalogue…
                    </div>
                  )}
                  {!searchLoading && (
                    <>
                      {searchProducts.length > 0 ? (
                        <>
                          <div className="eyebrow mb-3">
                            {searchProducts.length} catalog result
                            {searchProducts.length === 1 ? "" : "s"}
                          </div>
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-5">
                            {searchProducts.map((product) => (
                              <Link
                                key={product.id}
                                to="/product/$id"
                                params={{ id: product.id }}
                                className="group min-w-0"
                              >
                                <div className="relative aspect-[3/4] overflow-hidden bg-muted">
                                  {product.image ? (
                                    <img
                                      src={product.image}
                                      alt={product.name}
                                      loading="lazy"
                                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                                    />
                                  ) : (
                                    <div className="grid h-full place-items-center bg-secondary text-3xl font-display text-muted-foreground">
                                      {product.name.slice(0, 1)}
                                    </div>
                                  )}
                                  {product.stock === 0 && (
                                    <span className="absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-[9px] uppercase tracking-wider">
                                      Sold out
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2.5 text-[10px] uppercase tracking-widest text-primary">
                                  {product.brand}
                                </div>
                                <div className="mt-1 line-clamp-2 text-sm leading-snug">
                                  {product.name}
                                </div>
                                {product.rating && product.rating > 0 ? (
                                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                                    <Star className="h-3 w-3 fill-accent text-accent" />
                                    {product.rating.toFixed(1)}
                                  </div>
                                ) : null}
                                <div className="mt-1 text-[10px] text-muted-foreground">
                                  {[product.category, product.gender].filter(Boolean).join(" · ")}
                                </div>
                                <div className="mt-1.5 text-sm font-medium">
                                  {formatZAR(priceAfterDiscount(product))}
                                </div>
                              </Link>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div className="py-5">
                          <p className="font-display text-2xl">No exact matches yet.</p>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Try another style, product name, category, or brand.
                          </p>
                          <Link
                            to="/shop"
                            className="mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.18em] text-primary"
                          >
                            Browse all pieces <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ── BRANDS SECTION ── */}
        <section className="mx-auto grid max-w-[1540px] gap-12 px-4 py-20 md:grid-cols-[.8fr_1.2fr] md:px-8 md:py-32">
          <div className="flex flex-col justify-between reveal">
            <div>
              <div className="eyebrow mb-4">Independent designers</div>
              <h2 className="font-display text-5xl leading-[.95] md:text-7xl">
                The names
                <br />
                to know now.
              </h2>
            </div>
            <p className="mt-8 max-w-sm text-sm leading-7 text-muted-foreground">
              Meet the labels bringing a fresh, local point of view to the global conversation.
            </p>
            <Link to="/brands" className="mt-8 inline-flex w-fit items-center gap-3 text-link">
              Meet the ateliers <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 reveal reveal-delay-2">
            <div className="relative min-h-[380px] overflow-hidden sm:min-h-[560px]">
              <img
                src={brand1}
                alt="Independent South African designer"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
              <span className="absolute left-4 top-4 bg-background px-3 py-1.5 text-[10px] uppercase tracking-[.15em] shadow-sm">
                From the atelier
              </span>
            </div>
            <div className="flex flex-col justify-center border-y border-border py-8 sm:border-y-0 sm:border-l sm:px-8">
              <Sparkles className="mb-6 h-5 w-5 text-accent" />
              <p className="font-display text-2xl leading-tight md:text-3xl">
                Design with an unmistakable sense of place.
              </p>
              <div className="mt-8 space-y-0">
                {labels.length > 0 ? (
                  labels.slice(0, 6).map((label) => (
                    <Link
                      key={label}
                      to="/brand/$slug"
                      params={{ slug: slugify(label) }}
                      className="group flex items-center justify-between border-b border-border py-3 text-sm transition-all hover:pl-1 hover:text-primary"
                    >
                      <span>{label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground py-4">
                    Independent designer labels will be showcased here as ateliers launch.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── FEATURED PIECES (dark section) ── */}
        <section className="bg-foreground py-20 text-background md:py-28">
          <div className="mx-auto max-w-[1540px] px-4 md:px-8">
            <div className="mb-10 grid gap-5 md:grid-cols-2 md:items-end reveal">
              <div>
                <div className="eyebrow mb-3 text-background/50">The FrashionCart edit</div>
                <h2 className="font-display text-5xl leading-none md:text-6xl">
                  Pieces with a point of view.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-background/60">
                An evolving selection of objects, silhouettes and makers worth spending time with.
              </p>
            </div>
            {featuredPieces.length > 0 ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
                {featuredPieces.map((piece, i) => (
                  <Link
                    key={piece.id}
                    to="/product/$id"
                    params={{ id: piece.id }}
                    className={`group block reveal reveal-delay-${i + 1}`}
                  >
                    <div className="relative aspect-[3/4] overflow-hidden bg-background/10">
                      <img
                        src={piece.image}
                        alt={piece.name}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                      <span className="absolute bottom-3 left-3 text-[10px] uppercase tracking-[.16em] text-background opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-[-2px]">
                        View piece
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[10px] uppercase tracking-[.16em] text-background/50">
                        {piece.brand}
                      </div>
                      <div className="mt-1 text-sm text-background/90">{piece.name}</div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="border border-background/20 py-16 text-center">
                <p className="text-sm text-background/60">New designer collections arriving soon.</p>
                <Link to="/sell" className="mt-4 inline-flex items-center gap-2 text-xs text-primary underline">
                  Open a storefront
                </Link>
              </div>
            )}

            <div className="mt-12 flex justify-center">
              <Link
                to="/shop"
                className="inline-flex items-center gap-3 border border-background/30 px-7 py-3.5 text-[11px] uppercase tracking-[.2em] text-background hover:bg-background/10 transition-colors"
              >
                View complete catalogue <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── FULL CATALOGUE ── */}
        <section id="catalogue" className="mx-auto max-w-[1540px] px-4 py-20 md:px-8 md:py-32">
          <div className="mb-10 flex flex-col gap-5 border-b border-border pb-7 md:flex-row md:items-end md:justify-between reveal">
            <div>
              <div className="eyebrow mb-3">The complete catalogue</div>
              <h2 className="font-display text-5xl leading-none md:text-6xl">
                All the pieces, in one place.
              </h2>
            </div>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">
              Explore every available piece with its price, colours and sizes.
            </p>
          </div>
          {all.length === 0 ? (
            <div className="py-20 text-center">
              <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-secondary grid place-items-center text-muted-foreground">
                <Sparkles className="h-5 w-5" />
              </div>
              <p className="text-muted-foreground text-sm">The catalogue is being prepared.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
              {all.map((product) => (
                <ProductCard key={product.id} product={product} showSizes />
              ))}
            </div>
          )}
        </section>

        {/* ── STYLE STORIES / BRAND STORIES ── */}
        <section className="mx-auto max-w-[1540px] px-4 py-20 md:px-8 md:py-28">
          <div className="mb-9 reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="eyebrow mb-3">Atelier &amp; Brand Stories</div>
              <h2 className="font-display text-5xl md:text-6xl">A slower way to scroll.</h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-lg">
                Behind every piece is an artisan process, a designer's journey, and South African heritage.
              </p>
            </div>
            {publishedStories.length > 0 && (
              <div className="text-xs text-muted-foreground font-mono">
                {publishedStories.length} {publishedStories.length === 1 ? "story" : "stories"} published
              </div>
            )}
          </div>

          {publishedStories.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-3">
              {publishedStories.slice(0, 6).map((story) => (
                <article
                  key={story.id}
                  onClick={() => setActiveStory(story)}
                  className="group relative min-h-[420px] overflow-hidden rounded-lg bg-secondary p-6 md:min-h-[500px] md:p-8 cursor-pointer border border-border shadow-sm hover:shadow-md transition duration-300"
                >
                  <img
                    src={story.coverImage}
                    alt={story.title}
                    className="absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20 group-hover:from-black/95 transition-all duration-500" />

                  <div className="relative z-10 flex h-full flex-col justify-between text-white">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-white/20 backdrop-blur px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold">
                        {story.brandName}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider font-mono text-white/70">
                        {story.category}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-[10px] text-white/60 mb-2">
                        <Clock className="h-3 w-3" />
                        <span>{story.readTimeMinutes} min read</span>
                        <span>·</span>
                        <span>{story.authorName}</span>
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl leading-snug text-white group-hover:text-amber-200 transition">
                        {story.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-white/80 line-clamp-3">
                        {story.excerpt}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.16em] text-white font-semibold underline underline-offset-4 group-hover:translate-x-1 transition-transform">
                        Read story <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid gap-px bg-border md:grid-cols-3">
              <Story
                category="Atelier Journal"
                title="The Edit"
                copy="A considered guide to silhouettes that work beyond one occasion."
                image={p4}
                onRead={() =>
                  setActiveStory({
                    id: "editorial-1",
                    brandId: "frashioncart",
                    brandName: "FrashionCart Curated",
                    brandSlug: "frashioncart",
                    category: "Atelier & Craft",
                    title: "The Edit: Considered Silhouettes",
                    subtitle: "A seasonal reflection on South African garment architecture",
                    excerpt: "A considered guide to silhouettes that work beyond one occasion.",
                    content:
                      "In an era of hyper-accelerated fast fashion, South African ateliers are embracing intentional permanence. Every garment in this curation honors the tactile honesty of natural fibers—hand-spun mohair from the Eastern Cape, structured Cape Town wools, and breathable linens that move effortlessly from morning studio visits to evening gatherings.\n\nCrafted in small, respectful batches, these pieces resist seasonal obsolescence in favor of enduring design integrity.",
                    coverImage: p4,
                    authorName: "FrashionCart Editorial",
                    authorRole: "Fashion & Textile Desk",
                    publishedAt: new Date().toISOString(),
                    isPublished: true,
                    readTimeMinutes: 3,
                  })
                }
              />
              <Story
                category="Styling & Form"
                title="How to wear it"
                copy="An exercise in contrast: soft structure, sharp detail, and ease."
                image={p2}
                onRead={() =>
                  setActiveStory({
                    id: "editorial-2",
                    brandId: "frashioncart",
                    brandName: "FrashionCart Curated",
                    brandSlug: "frashioncart",
                    category: "Collections & Runway",
                    title: "How to Wear It: Soft Structure & Ease",
                    subtitle: "Juxtaposing tailoring with modern relaxed forms",
                    excerpt: "An exercise in contrast: soft structure, sharp detail, and ease.",
                    content:
                      "True style lies in the interplay of tension. Pair an unstructured, hand-tailored wool blazer with fluid pleated crepe trousers, or juxtapose raw linen textures with fine silver jewelry forged in Johannesburg.\n\nThe South African aesthetic is distinctive: never over-studied, deeply rooted in natural light, and celebrating the artisan touch in every stitch.",
                    coverImage: p2,
                    authorName: "FrashionCart Editorial",
                    authorRole: "Style Direction",
                    publishedAt: new Date().toISOString(),
                    isPublished: true,
                    readTimeMinutes: 2,
                  })
                }
              />
              <Story
                category="Artisan Craft"
                title="From the atelier"
                copy="The makers, materials and moments behind a new local language of dress."
                image={brand1}
                onRead={() =>
                  setActiveStory({
                    id: "editorial-3",
                    brandId: "frashioncart",
                    brandName: "FrashionCart Curated",
                    brandSlug: "frashioncart",
                    category: "Heritage & Culture",
                    title: "From the Atelier: The New Language of Dress",
                    subtitle: "Meeting the independent designers shaping African luxury",
                    excerpt: "The makers, materials and moments behind a new local language of dress.",
                    content:
                      "Across studios in Maboneng, Salt River, and Morningside, South African designers are rewriting global fashion narratives. By merging ancestral textile weaving traditions with cutting-edge bespoke tailoring, our independent brands create garments with soul, provenance, and uncompromising beauty.\n\nEvery purchase on FrashionCart directly supports local jobs, textile mills, and independent design ateliers across South Africa.",
                    coverImage: brand1,
                    authorName: "FrashionCart Editorial",
                    authorRole: "Atelier Chronicle",
                    publishedAt: new Date().toISOString(),
                    isPublished: true,
                    readTimeMinutes: 4,
                  })
                }
              />
            </div>
          )}
        </section>

        {/* ── SELL CTA ── */}
        <section className="mx-auto max-w-[1540px] px-4 pb-20 md:px-8 md:pb-32">
          <div className="relative overflow-hidden bg-primary px-7 py-16 md:px-16 md:py-24">
            {/* Decorative large letter */}
            <div className="pointer-events-none absolute right-0 top-0 select-none font-display text-[12rem] leading-none text-primary-foreground/8 md:text-[20rem]">
              F
            </div>
            <div className="relative max-w-2xl">
              <div className="eyebrow mb-4 text-primary-foreground/60">For independent labels</div>
              <h2 className="font-display text-5xl leading-[.95] text-primary-foreground md:text-7xl">
                A home for what's next.
              </h2>
              <p className="mt-7 max-w-lg text-sm leading-7 text-primary-foreground/70">
                Bring your collection into a marketplace built for discovery, conversation and
                considered fashion.
              </p>
              <Link
                to="/sell"
                className="mt-9 inline-flex items-center gap-3 bg-background text-foreground px-6 py-3.5 text-[11px] uppercase tracking-[.18em] hover:bg-background/90 transition-colors"
              >
                Sell on FrashionCart <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── STORY READER MODAL ── */}
        {activeStory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-xl border border-border bg-background shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
              <div className="relative aspect-[16/9] w-full bg-secondary">
                <img
                  src={activeStory.coverImage}
                  alt={activeStory.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  className="absolute top-4 right-4 rounded-full bg-background/80 backdrop-blur p-2 text-foreground hover:bg-background transition shadow cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-4 left-4 flex items-center gap-2">
                  <span className="rounded bg-background/90 backdrop-blur px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold">
                    {activeStory.category}
                  </span>
                  <span className="rounded bg-primary text-primary-foreground px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold">
                    By {activeStory.brandName}
                  </span>
                </div>
              </div>

              <div className="p-8 space-y-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                    <Clock className="h-3 w-3" />
                    <span>{activeStory.readTimeMinutes} min read</span>
                    <span>·</span>
                    <span>Published {new Date(activeStory.publishedAt).toLocaleDateString("en-ZA")}</span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl leading-tight">
                    {activeStory.title}
                  </h1>
                  {activeStory.subtitle && (
                    <p className="mt-2 text-base text-muted-foreground font-medium">
                      {activeStory.subtitle}
                    </p>
                  )}
                  <div className="mt-4 flex items-center gap-2.5 border-y border-border py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary font-display text-xs">
                      {activeStory.authorName.slice(0, 1)}
                    </div>
                    <div>
                      <div className="text-xs font-semibold">{activeStory.authorName}</div>
                      <div className="text-[10px] text-muted-foreground">{activeStory.authorRole}</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 text-sm leading-relaxed text-foreground/90 whitespace-pre-line font-serif">
                  {activeStory.content}
                </div>

                <div className="rounded-lg border border-border bg-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Designer Atelier
                    </div>
                    <div className="font-display text-lg">{activeStory.brandName}</div>
                    <div className="text-xs text-muted-foreground">
                      {activeStory.brandLocation || "South Africa"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/shop"
                      search={{ q: activeStory.brandName }}
                      onClick={() => setActiveStory(null)}
                      className="inline-flex items-center gap-2 bg-foreground text-background px-4 py-2 text-xs uppercase tracking-wider font-semibold hover:bg-foreground/90 transition"
                    >
                      Explore Pieces <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveStory(null)}
                      className="rounded border border-border px-4 py-2 text-xs uppercase tracking-wider hover:bg-secondary transition"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function Story({
  title,
  copy,
  image,
  category,
  onRead,
}: {
  title: string;
  copy: string;
  image: string;
  category?: string;
  onRead?: () => void;
}) {
  return (
    <article
      onClick={onRead}
      className="group relative min-h-[400px] overflow-hidden bg-secondary p-6 md:min-h-[500px] md:p-8 cursor-pointer"
    >
      <img
        src={image}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-700 ease-out group-hover:scale-[1.06] group-hover:opacity-100"
      />
      <div className="absolute inset-0 bg-surface-inverse/55 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="eyebrow transition-colors duration-300 group-hover:text-background/60">
          {category || "Journal"}
        </div>
        <div>
          <h3 className="font-display text-3xl transition-colors duration-300 group-hover:text-background">
            {title}
          </h3>
          <p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground transition-colors duration-300 group-hover:text-background/75">
            {copy}
          </p>
          <span className="mt-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.16em] underline underline-offset-4 transition-all duration-300 group-hover:text-background group-hover:translate-x-1">
            Read story <ArrowRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </article>
  );
}
