import { Link, useNavigate } from "@tanstack/react-router";
import {
  Search,
  ShoppingBag,
  Menu,
  LogOut,
  Heart,
  X,
  User,
  Shirt,
  Users,
  Baby,
  Dumbbell,
  Store,
  Home,
  Package,
  ClipboardList,
  LayoutDashboard,
  Settings,
  UserRound,
  ArrowRight,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { useCart } from "@/lib/cart-store";
import { useAuth } from "@/lib/auth-store";
import { useWishlist } from "@/lib/wishlist-store";
import { useProducts } from "@/lib/products-store";
import { searchLocalProducts } from "@/lib/catalog-search";
import { getPublicBrands, type PublicBrand } from "@/lib/brands";
import { formatZAR, type Product } from "@/lib/mock-data";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Wordmark } from "./wordmark";

const TRENDING_SEARCHES = [
  "Evening Gowns",
  "Bespoke Suiting",
  "Linen Shirts",
  "Maxi Dresses",
  "Artisanal Footwear",
  "Luxury Bags",
];

export function SiteHeader() {
  const navigate = useNavigate();
  const { count } = useCart();
  const { user, logout } = useAuth();
  const { count: wishCount } = useWishlist();
  const { all: allProducts } = useProducts();

  const [accountMenu, setAccountMenu] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileClosing, setMobileClosing] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [brands, setBrands] = useState<PublicBrand[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void getPublicBrands(allProducts).then((res) => {
      if (!cancelled) setBrands(res);
    });
    return () => {
      cancelled = true;
    };
  }, [allProducts]);

  const closeMobile = useCallback(() => {
    setMobileClosing(true);
    setTimeout(() => {
      setMobileOpen(false);
      setMobileClosing(false);
    }, 220);
  }, []);

  // Close search overlay
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
  }, []);

  // Close account dropdown when clicking outside
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setAccountMenu(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Header scroll shadow
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("has-mobile-site-nav");
    return () => root.classList.remove("has-mobile-site-nav");
  }, []);

  // Lock body scroll when mobile nav or search overlay is open
  useEffect(() => {
    if (!mobileOpen && !searchOpen) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [mobileOpen, searchOpen]);

  // Focus search input when search opens
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [searchOpen]);

  // Keyboard navigation for search & mobile menu
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (searchOpen) closeSearch();
        else if (mobileOpen) closeMobile();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeMobile, closeSearch, mobileOpen, searchOpen]);

  // Live search filtering
  const matchingProducts = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchLocalProducts(allProducts, searchQuery).slice(0, 5);
  }, [allProducts, searchQuery]);

  const matchingBrands = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return brands.filter(
      (b) => b.name.toLowerCase().includes(q) || b.tagline.toLowerCase().includes(q),
    ).slice(0, 3);
  }, [brands, searchQuery]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = searchQuery.trim();
    if (!clean) return;
    closeSearch();
    navigate({ to: "/shop", search: { q: clean } });
  };

  const accountLink = user
    ? user.role === "seller"
      ? ("/seller" as const)
      : ("/account" as const)
    : ("/account" as const);

  const navLinks = [
    { to: "/shop" as const, label: "Shop", hash: undefined, exact: true, icon: Shirt },
    { to: "/shop" as const, label: "Women", hash: "women", icon: User },
    { to: "/shop" as const, label: "Men", hash: "men", icon: User },
    { to: "/shop" as const, label: "Unisex", hash: "unisex", icon: Users },
    { to: "/shop" as const, label: "Kids", hash: "kids", icon: Baby },
    { to: "/shop" as const, label: "Sports", hash: "sports-kits", icon: Dumbbell },
    { to: "/brands" as const, label: "Brands", hash: undefined, icon: Store },
    { to: "/sell" as const, label: "Sell", hash: undefined, icon: Store },
  ];

  const mobileTabs = !user
    ? [
        { to: "/" as const, label: "Home", icon: Home },
        { to: "/shop" as const, label: "Products", icon: Package },
        { to: "/brands" as const, label: "Brands", icon: Store },
        { to: "/sell" as const, label: "Sell", icon: Shirt },
        { to: "/login" as const, label: "Account", icon: UserRound },
      ]
    : [
        { to: "/" as const, label: "Home", icon: Home },
        { to: "/shop" as const, label: "Products", icon: Package },
        user.role === "seller"
          ? { to: "/seller" as const, label: "Dashboard", icon: LayoutDashboard }
          : user.role === "admin" || user.role === "super_admin"
            ? { to: "/admin" as const, label: "Dashboard", icon: LayoutDashboard }
            : { to: "/account/orders" as const, label: "Orders", icon: ClipboardList },
        { to: "/account/profile" as const, label: "Profile", icon: UserRound },
        { to: "/account/settings" as const, label: "Settings", icon: Settings },
      ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md transition-shadow duration-300 ${
          scrolled ? "shadow-[0_1px_12px_oklch(0.13_0.012_60_/_0.07)]" : ""
        }`}
      >
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between px-2 xs:px-3 sm:px-6 md:px-10">
          {/* Left: hamburger + wordmark + desktop nav */}
          <div className="flex items-center gap-1 xs:gap-1.5 sm:gap-4 md:gap-7 min-w-0">
            <button
              className="lg:hidden p-2 -ml-1 rounded-sm text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              aria-controls="mobile-site-navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/"
              aria-label="FrashionCart home"
              className="shrink min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 py-1"
            >
              <Wordmark size="responsive" />
            </Link>

            <nav
              className="hidden lg:flex items-center gap-3 xl:gap-5 whitespace-nowrap ml-2"
              aria-label="Primary navigation"
            >
              {navLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  hash={link.hash}
                  activeOptions={link.exact ? { exact: true } : { includeHash: !!link.hash }}
                  activeProps={{ className: "text-foreground font-medium" }}
                  className="text-[13px] text-muted-foreground hover:text-foreground transition-colors duration-150"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Right: actions */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search brands, designers and styles"
              aria-expanded={searchOpen}
              className="p-2.5 rounded-sm text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Search className="h-[19px] w-[19px]" />
            </button>

            {/* Wishlist (visible on tablet and desktop) */}
            <Link
              to="/wishlist"
              aria-label={`Wishlist${wishCount ? ` (${wishCount})` : ""}`}
              className="relative p-2.5 rounded-sm text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
            >
              <Heart className="h-[18px] w-[18px]" />
              {wishCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground leading-none">
                  {wishCount}
                </span>
              )}
            </Link>

            {/* Account */}
            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setAccountMenu((v) => !v)}
                  className="flex items-center gap-2 p-1.5 sm:p-2 rounded-sm hover:bg-secondary transition-colors min-h-[44px] min-w-[44px] justify-center"
                  aria-label="Account menu"
                  aria-expanded={accountMenu}
                  aria-haspopup="true"
                >
                  <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/25 grid place-items-center text-[11px] font-semibold text-primary uppercase shrink-0">
                    {user.firstName[0]}
                    {user.lastName[0]}
                  </div>
                  <span className="hidden md:block text-[12px] font-medium max-w-[80px] truncate">
                    {user.firstName}
                  </span>
                </button>

                {accountMenu && (
                  <div
                    className="absolute right-0 mt-2 w-64 border border-border bg-background shadow-lg shadow-foreground/[0.06] z-50 rounded-sm overflow-hidden"
                    role="menu"
                  >
                    <div className="border-b border-border px-4 py-3.5">
                      <div className="text-sm font-medium">
                        {user.firstName} {user.lastName}
                      </div>
                      <div className="text-xs text-muted-foreground truncate mt-0.5">
                        {user.email}
                      </div>
                      <div className="mt-2 inline-block bg-primary/10 text-primary px-2 py-0.5 text-[10px] uppercase tracking-widest font-medium rounded-sm">
                        {user.role === "seller" ? (user.brandName ?? "Seller") : "Shopper"}
                      </div>
                    </div>
                    <Link
                      to={accountLink}
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-secondary transition-colors"
                      role="menuitem"
                    >
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      {user.role === "seller" ? "Seller dashboard" : "My account"}
                    </Link>
                    <Link
                      to="/wishlist"
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-secondary transition-colors"
                      role="menuitem"
                    >
                      <Heart className="h-3.5 w-3.5 text-muted-foreground" />
                      Wishlist
                    </Link>
                    <Link
                      to="/cart"
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-secondary transition-colors"
                      role="menuitem"
                    >
                      <ShoppingBag className="h-3.5 w-3.5 text-muted-foreground" />
                      My bag
                    </Link>
                    <div className="border-t border-border">
                      <button
                        onClick={() => {
                          logout();
                          setAccountMenu(false);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                        role="menuitem"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium tracking-wide text-foreground/75 hover:text-foreground transition-colors min-h-[44px]"
              >
                <User className="h-4 w-4" />
                Sign in
              </Link>
            )}

            {/* Bag */}
            <Link
              to="/cart"
              className="relative p-2.5 rounded-sm text-foreground/70 hover:text-foreground hover:bg-secondary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label={`Bag${count ? ` (${count})` : ""}`}
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              {count > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground leading-none">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Interactive Search Modal / Overlay */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search catalog"
          className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-md animate-in fade-in duration-200"
        >
          {/* Top Search Bar */}
          <div className="border-b border-border bg-background shadow-xs">
            <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
              <Search className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
              <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search brands, designers and styles..."
                  className="w-full bg-transparent text-sm sm:text-base outline-none text-foreground placeholder:text-muted-foreground font-medium"
                />
              </form>

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search input"
                  className="p-2 text-muted-foreground hover:text-foreground transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleSearchSubmit}
                disabled={!searchQuery.trim()}
                className="hidden sm:inline-flex bg-foreground text-background px-4 py-2 text-xs uppercase tracking-widest font-medium hover:opacity-90 disabled:opacity-30 transition-opacity"
              >
                Search
              </button>

              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className="border border-border p-2 sm:px-3 text-xs uppercase tracking-widest hover:bg-secondary transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          {/* Search Suggestions & Live Results Body */}
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-8">
              {/* Empty state: Trending chips & designers */}
              {!searchQuery.trim() && (
                <div className="space-y-8">
                  <div>
                    <div className="eyebrow mb-3 text-primary flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Trending Searches
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {TRENDING_SEARCHES.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            setSearchQuery(term);
                            navigate({ to: "/shop", search: { q: term } });
                            closeSearch();
                          }}
                          className="border border-border bg-card px-3.5 py-2 text-xs hover:border-foreground hover:bg-secondary transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>

                  {brands.length > 0 && (
                    <div>
                      <div className="eyebrow mb-3 text-primary">Featured South African Labels</div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {brands.slice(0, 4).map((brand) => (
                          <Link
                            key={brand.slug}
                            to="/brand/$slug"
                            params={{ slug: brand.slug }}
                            onClick={closeSearch}
                            className="flex items-center justify-between border border-border bg-card p-3 hover:border-foreground transition-colors group"
                          >
                            <div>
                              <div className="text-sm font-medium group-hover:text-primary transition-colors">
                                {brand.name}
                              </div>
                              <div className="text-xs text-muted-foreground">{brand.location}</div>
                            </div>
                            <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active search with results */}
              {searchQuery.trim() && (
                <div className="space-y-6">
                  {/* Matching Brands */}
                  {matchingBrands.length > 0 && (
                    <div>
                      <div className="eyebrow mb-3 text-primary">Designers & Brands</div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {matchingBrands.map((b) => (
                          <Link
                            key={b.slug}
                            to="/brand/$slug"
                            params={{ slug: b.slug }}
                            onClick={closeSearch}
                            className="border border-border bg-card p-3.5 hover:border-foreground transition-colors group"
                          >
                            <div className="text-sm font-semibold group-hover:text-primary transition-colors">
                              {b.name}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">{b.tagline}</div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Matching Products */}
                  {matchingProducts.length > 0 && (
                    <div>
                      <div className="eyebrow mb-3 text-primary">Matching Pieces & Collections</div>
                      <div className="divide-y divide-border border border-border bg-card">
                        {matchingProducts.map((p) => (
                          <Link
                            key={p.id}
                            to="/product/$id"
                            params={{ id: p.id }}
                            onClick={closeSearch}
                            className="flex items-center gap-4 p-3 hover:bg-secondary/50 transition-colors group"
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-14 w-12 object-cover rounded-xs shrink-0 bg-muted"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                                {p.brand}
                              </div>
                              <div className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                                {p.name}
                              </div>
                              <div className="text-xs font-semibold text-foreground mt-0.5">
                                {formatZAR(p.price)}
                              </div>
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                          </Link>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="mt-4 w-full border border-foreground bg-foreground text-background py-3 text-xs uppercase tracking-widest font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                      >
                        View all results in Shop <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {/* No results */}
                  {matchingBrands.length === 0 && matchingProducts.length === 0 && (
                    <div className="border border-dashed border-border p-8 text-center bg-card">
                      <p className="font-display text-2xl text-foreground">No pieces or designers found</p>
                      <p className="mt-2 text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                        We couldn’t find anything matching “{searchQuery}”. Try searching by garment silhouette, category (e.g. dresses, knitwear), or designer name.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          closeSearch();
                          navigate({ to: "/shop" });
                        }}
                        className="mt-5 btn-primary inline-flex"
                      >
                        Explore Full Catalog
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_oklch(0_0_0_/_0.06)] backdrop-blur lg:hidden"
        aria-label="Primary mobile navigation"
      >
        {mobileTabs.map(({ to, label, icon: Icon }) => (
          <Link
            key={label}
            to={to}
            activeProps={{ className: "text-foreground" }}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>

      {/* Compact mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="mobile-nav-backdrop absolute inset-0 bg-surface-inverse/65 backdrop-blur-sm"
            onClick={closeMobile}
          />
          {/* Drawer panel */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            id="mobile-site-navigation"
            className={`mobile-nav-panel${mobileClosing ? " closing" : ""} absolute inset-y-0 left-0 flex w-[82vw] min-w-[260px] flex-col border-r border-border bg-background shadow-2xl`}
          >
            {/* Panel header */}
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
              <Wordmark size="sm" />
              <button
                onClick={closeMobile}
                aria-label="Close menu"
                className="grid h-9 w-9 place-items-center text-muted-foreground transition-colors hover:text-foreground min-h-[44px] min-w-[44px]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Nav links */}
            <nav
              className="mobile-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
              aria-label="Mobile navigation"
            >
              <div className="eyebrow mb-3">Explore</div>
              <div className="border-y border-border/70">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.label}
                      to={link.to}
                      hash={link.hash}
                      onClick={closeMobile}
                      className="group flex min-h-11 items-center justify-between border-b border-border/60 py-2.5 last:border-0"
                    >
                      <span className="flex items-center gap-3 text-[19px] leading-6 transition-colors duration-150 group-hover:text-primary">
                        <Icon className="h-4 w-4 text-primary/80" aria-hidden="true" />
                        {link.label}
                      </span>
                      <span
                        className="font-display text-xl text-muted-foreground"
                        aria-hidden="true"
                      >
                        ›
                      </span>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5 border-y border-border/70">
                <div className="eyebrow py-3">Account</div>
                <Link
                  to="/wishlist"
                  onClick={closeMobile}
                  className="flex min-h-11 items-center gap-3 border-b border-border/60 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Heart className="h-4 w-4" /> Wishlist
                  {wishCount > 0 && (
                    <span className="ml-auto badge badge-primary">{wishCount}</span>
                  )}
                </Link>
                <Link
                  to="/cart"
                  onClick={closeMobile}
                  className="flex min-h-11 items-center gap-3 border-b border-border/60 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ShoppingBag className="h-4 w-4" /> Bag
                  {count > 0 && <span className="ml-auto badge badge-primary">{count}</span>}
                </Link>
                <Link
                  to={accountLink}
                  onClick={closeMobile}
                  className="flex min-h-11 items-center gap-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <User className="h-4 w-4" />
                  {user ? (user.role === "seller" ? "Seller dashboard" : "My account") : "Sign in"}
                </Link>
              </div>
            </nav>

            {/* Panel footer */}
            <div className="shrink-0 border-t border-border px-4 py-3">
              <p className="text-[11px] text-muted-foreground">
                © {new Date().getFullYear()} FrashionCart S.A
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
