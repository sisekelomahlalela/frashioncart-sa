import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { ProductCardSkeleton } from "@/components/product-card-skeleton";
import {
  CATEGORIES,
  GENDERS,
  categoriesForProduct,
  priceAfterDiscount,
  type Product,
} from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { X, SlidersHorizontal, Search, RotateCcw, ShoppingBag } from "lucide-react";

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === "string" ? search.q : typeof search.search === "string" ? search.search : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop Designer Collections & South African Fashion — FrashionCart S.A." },
      {
        name: "description",
        content:
          "Browse curated luxury womenswear, menswear, kidswear, footwear, and sports kits from independent South African designers. Fast, insured courier delivery across South Africa.",
      },
      { property: "og:title", content: "Shop Designer Collections & South African Fashion — FrashionCart S.A." },
      {
        property: "og:description",
        content:
          "Discover luxury womenswear, menswear, kidswear, and footwear from South Africa's finest independent designers.",
      },
      { property: "og:url", content: "https://frashioncart.com/shop" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      { property: "og:locale", content: "en_ZA" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Shop Designer Collections & South African Fashion — FrashionCart S.A." },
      { name: "twitter:description", content: "Discover luxury fashion from independent South African designers." },
      { name: "twitter:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/shop" }],
  }),
  component: Shop,
});

type Sort = "new" | "trending" | "discount" | "low" | "high" | "rating";

function Shop() {
  const { all } = useProducts();
  const hash = useLocation({ select: (location) => location.hash });
  const search = Route.useSearch();
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [q, setQ] = useState(search?.q || "");
  const [cat, setCat] = useState<string | null>(null);
  const [gender, setGender] = useState<string | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState<number>(15000);
  const [sort, setSort] = useState<Sort>("new");

  useEffect(() => {
    if (search?.q !== undefined) {
      setQ(search.q);
    }
  }, [search?.q]);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 220);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const normalizedHash = hash.toLowerCase();
    const genderByHash: Record<string, string> = {
      women: "Women",
      men: "Men",
      unisex: "Unisex",
      kids: "Kids",
    };
    setGender(genderByHash[normalizedHash] ?? null);
    setCat(
      normalizedHash === "sports-kits"
        ? "Sports Kits"
        : normalizedHash === "footwear"
          ? "Footwear"
          : null,
    );
  }, [hash]);

  const brands = useMemo(() => Array.from(new Set(all.map((p) => p.brand))).sort(), [all]);
  const categories = useMemo(
    () => Array.from(new Set([...CATEGORIES, ...all.flatMap(categoriesForProduct)])).sort(),
    [all],
  );
  const allSizes = useMemo(() => Array.from(new Set(all.flatMap((p) => p.sizes))), [all]);
  const allColors = useMemo(() => {
    const map = new Map<string, string>();
    all.forEach((p) => p.colors.forEach((c) => map.set(c.name, c.hex)));
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [all]);

  let items: Product[] = all.filter(
    (p) =>
      (!cat || categoriesForProduct(p).includes(cat)) &&
      (!gender || p.gender === gender) &&
      (!brand || p.brand === brand) &&
      (!size || p.sizes.includes(size)) &&
      (!color || p.colors.some((c) => c.name === color)) &&
      (!minRating || (p.rating ?? 0) >= minRating) &&
      priceAfterDiscount(p) <= maxPrice &&
      (!q || (p.name + " " + p.brand).toLowerCase().includes(q.toLowerCase())),
  );

  if (sort === "low")
    items = [...items].sort((a, b) => priceAfterDiscount(a) - priceAfterDiscount(b));
  else if (sort === "high")
    items = [...items].sort((a, b) => priceAfterDiscount(b) - priceAfterDiscount(a));
  else if (sort === "trending")
    items = [...items].sort((a, b) => Number(b.trending) - Number(a.trending));
  else if (sort === "discount")
    items = [...items].sort((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0));
  else if (sort === "rating") items = [...items].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  const reset = () => {
    setCat(null);
    setGender(null);
    setBrand(null);
    setSize(null);
    setColor(null);
    setMinRating(0);
    setMaxPrice(15000);
    setQ("");
  };

  const activeCount = [
    cat,
    gender,
    brand,
    size,
    color,
    minRating ? "r" : null,
    maxPrice < 15000 ? "p" : null,
    q,
  ].filter(Boolean).length;

  const filtersPanel = (
    <div className="space-y-7 text-sm">
      <FilterGroup title="Category">
        <ChipList items={categories} value={cat} onChange={setCat} />
      </FilterGroup>
      <FilterGroup title="Gender">
        <ChipList items={GENDERS} value={gender} onChange={setGender} />
      </FilterGroup>
      <FilterGroup title="Brand">
        <ChipList items={brands} value={brand} onChange={setBrand} />
      </FilterGroup>
      <FilterGroup title="Size">
        <ChipList items={allSizes} value={size} onChange={setSize} small />
      </FilterGroup>
      <FilterGroup title="Colour">
        <div className="flex flex-wrap gap-2">
          {allColors.map((c) => (
            <button
              key={c.name}
              onClick={() => setColor(color === c.name ? null : c.name)}
              aria-label={c.name}
              className={`flex items-center gap-2 border px-2 py-1 text-[11px] uppercase tracking-widest transition-all ${
                color === c.name
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border hover:border-foreground/50"
              }`}
            >
              <span
                className="inline-block h-3 w-3 rounded-full border border-border"
                style={{ backgroundColor: c.hex }}
              />
              {c.name}
            </button>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title={`Max price · R${maxPrice.toLocaleString("en-ZA")}`}>
        <input
          type="range"
          min={500}
          max={15000}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(parseInt(e.target.value))}
          className="w-full accent-primary"
        />
        <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
          <span>R500</span>
          <span>R15 000</span>
        </div>
      </FilterGroup>
      <FilterGroup title="Minimum rating">
        <div className="flex gap-2 flex-wrap">
          {[0, 4, 4.5, 4.8].map((r) => (
            <button
              key={r}
              onClick={() => setMinRating(r)}
              className={`border px-3 py-1.5 text-[11px] uppercase tracking-widest transition-all ${
                minRating === r
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:border-foreground/50"
              }`}
            >
              {r === 0 ? "Any" : `${r}★+`}
            </button>
          ))}
        </div>
      </FilterGroup>

      {activeCount > 0 && (
        <button
          onClick={reset}
          className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-primary hover:text-primary/70 transition-colors"
        >
          <RotateCcw className="h-3 w-3" /> Reset all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-[1440px] px-6 py-12 md:px-10">
        {/* Page heading */}
        <div className="eyebrow mb-3">Marketplace</div>
        <h1 className="font-display text-5xl md:text-6xl mb-8">
          {gender ? `${gender}` : (cat ?? "Everything")}
          <span className="text-primary">.</span>
        </h1>

        {/* Search + sort bar */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-border pb-5">
          {/* Mobile filter button */}
          <button onClick={() => setFiltersOpen(true)} className="md:hidden btn-outline w-fit">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeCount > 0 && <span className="badge badge-primary ml-1">{activeCount}</span>}
          </button>

          <div className="flex flex-1 items-center gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search products or brands"
                className="w-full border-b border-border bg-transparent py-2 pl-6 text-sm outline-none placeholder:text-muted-foreground focus:border-primary transition-colors"
              />
              {q && (
                <button
                  onClick={() => setQ("")}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Sort */}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="border-b border-border bg-transparent py-2 text-sm text-foreground outline-none cursor-pointer hover:border-primary transition-colors focus:border-primary"
            >
              <option value="new">Newest</option>
              <option value="trending">Trending</option>
              <option value="discount">Best discount</option>
              <option value="rating">Top rated</option>
              <option value="low">Price · low</option>
              <option value="high">Price · high</option>
            </select>
          </div>
        </div>

        {/* Grid layout */}
        <div className="grid gap-10 md:grid-cols-[220px_1fr]">
          {/* Desktop sidebar filters */}
          <aside className="hidden md:block sticky top-24 self-start">
            {activeCount > 0 && (
              <div className="mb-5 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {activeCount} filter{activeCount !== 1 ? "s" : ""} active
                </span>
                <button
                  onClick={reset}
                  className="text-[11px] text-primary hover:text-primary/70 transition-colors"
                >
                  Reset
                </button>
              </div>
            )}
            {filtersPanel}
          </aside>

          {/* Product grid */}
          <div>
            <div className="mb-5 text-xs text-muted-foreground">
              {!loading && (
                <>
                  {items.length} piece{items.length !== 1 ? "s" : ""} from{" "}
                  {new Set(items.map((i) => i.brand)).size} brand
                  {new Set(items.map((i) => i.brand)).size !== 1 ? "s" : ""}
                </>
              )}
            </div>
            {loading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-24 text-center">
                <div className="mx-auto mb-5 h-14 w-14 rounded-full bg-secondary grid place-items-center text-muted-foreground">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <h3 className="font-display text-2xl mb-2">Nothing matches your filters.</h3>
                <p className="text-sm text-muted-foreground mb-6">
                  Try adjusting or clearing your filters to see more pieces.
                </p>
                <button onClick={reset} className="btn-primary mx-auto">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6">
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filter drawer */}
      {filtersOpen && (
        <div
          className="fixed inset-0 z-50 bg-surface-inverse/65 backdrop-blur-sm md:hidden"
          onClick={() => setFiltersOpen(false)}
        >
          <div
            className="absolute inset-y-0 right-0 w-80 max-w-full overflow-y-auto bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <div className="eyebrow">Filters</div>
                {activeCount > 0 && (
                  <div className="text-xs text-muted-foreground mt-0.5">{activeCount} active</div>
                )}
              </div>
              <button
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="p-2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filtersPanel}
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow mb-3">{title}</div>
      {children}
    </div>
  );
}

function ChipList({
  items,
  value,
  onChange,
  small,
}: {
  items: string[];
  value: string | null;
  onChange: (v: string | null) => void;
  small?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <button
          key={it}
          onClick={() => onChange(value === it ? null : it)}
          className={`border ${small ? "px-2.5 py-1" : "px-3 py-1.5"} text-[11px] uppercase tracking-widest transition-all ${
            value === it
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border hover:border-foreground/50"
          }`}
        >
          {it}
        </button>
      ))}
    </div>
  );
}
