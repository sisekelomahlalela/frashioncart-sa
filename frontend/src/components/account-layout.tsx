import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-store";
import { useTheme, type ThemeMode } from "@/lib/theme-store";
import {
  Bell,
  ChevronRight,
  Heart,
  Home,
  LogOut,
  Search,
  ShoppingBag,
  Settings2,
  Tag,
  UserRound,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import type { ReactNode } from "react";

const groups = [
  {
    title: "Shopping & orders",
    items: [
      ["Orders", "/account/orders"],
      ["Returns & exchanges", "/account/returns"],
      ["Tax invoices", "/account/invoices"],
      ["Address book", "/account/addresses"],
      ["Product reviews", "/account/reviews"],
    ],
  },
  {
    title: "Money & benefits",
    items: [
      ["Coupons & offers", "/account/coupons"],
      ["Gift vouchers", "/account/gift-vouchers"],
      ["Credits & refunds", "/account/credits"],
      ["Payment methods", "/account/payment-methods"],
    ],
  },
  {
    title: "Account & preferences",
    items: [
      ["Personal details", "/account/profile"],
      ["Account settings", "/account/settings"],
      ["App & display settings", "/account/settings/appearance"],
      ["Privacy & security", "/account/settings/security"],
      ["Notifications", "/account/settings/notifications"],
    ],
  },
  {
    title: "Support",
    items: [
      ["Help & support", "/account/help"],
      ["Terms & policies", "/account/terms"],
    ],
  },
] as const;

export function AccountLayout({
  children,
  title = "My FrashionCart",
}: {
  children: ReactNode;
  title?: string;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("has-mobile-account-nav");
    return () => root.classList.remove("has-mobile-account-nav");
  }, []);

  const handleLogout = async () => {
    await logout();
    void navigate({ to: "/" });
  };

  const initial = (user?.firstName?.[0] || user?.fullName?.[0] || user?.email?.[0] || "F").toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-5 py-5 md:px-10">
          <Link to="/" aria-label="FrashionCart home">
            <Wordmark />
          </Link>
          <nav
            className="flex items-center gap-5 text-xs uppercase tracking-widest"
            aria-label="Shopping navigation"
          >
            <Link to="/shop" className="hidden hover:opacity-60 md:inline font-medium">
              Shop
            </Link>
            <Link to="/wishlist" aria-label="Wishlist" className="hover:opacity-60 transition-opacity">
              <Heart className="h-5 w-5" />
            </Link>
            <Link to="/cart" aria-label="Cart" className="hover:opacity-60 transition-opacity">
              <ShoppingBag className="h-5 w-5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-5 sm:py-8 lg:px-10 lg:py-14">
        <div className="mb-10 flex items-end justify-between gap-5 border-b border-border pb-8">
          <div>
            <div className="eyebrow mb-3">Account</div>
            <h1 className="font-display text-4xl md:text-6xl">{title}</h1>
          </div>
          {user && (
            <button
              onClick={handleLogout}
              className="hidden items-center gap-2 text-xs uppercase tracking-widest hover:opacity-60 md:flex font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
          )}
        </div>

        <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside
            className="hidden lg:sticky lg:top-6 lg:block lg:self-start"
            aria-label="Account navigation"
          >
            <div className="mb-6 border border-border p-5 bg-card">
              {user ? (
                <>
                  <div className="grid h-12 w-12 place-items-center bg-foreground text-background font-display text-2xl font-semibold rounded-sm">
                    {initial}
                  </div>
                  <div className="mt-4 font-medium text-foreground truncate">
                    {user.fullName || `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email}
                  </div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">{user.email}</div>
                  <Link
                    to="/account/profile"
                    className="mt-4 inline-block text-xs uppercase tracking-widest underline underline-offset-4 text-primary hover:opacity-80 font-medium"
                  >
                    View profile
                  </Link>
                </>
              ) : (
                <>
                  <div className="font-display text-2xl">Welcome to FrashionCart</div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Sign in to manage your account, orders, and preferences.
                  </p>
                </>
              )}
            </div>

            <div className="space-y-6">
              {groups.map((group) => (
                <div key={group.title}>
                  <div className="eyebrow mb-2">{group.title}</div>
                  <nav className="divide-y divide-border border-y border-border bg-card">
                    {group.items.map(([label, to]) => (
                      <Link
                        key={to}
                        to={to as never}
                        activeProps={{ className: "bg-secondary font-medium" }}
                        className="flex min-h-11 items-center justify-between px-3 text-sm hover:bg-secondary/60 transition-colors"
                      >
                        <span>{label}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    ))}
                  </nav>
                </div>
              ))}
            </div>

            {user ? (
              <button
                onClick={handleLogout}
                className="mt-8 flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            ) : (
              <div className="mt-8 space-y-3">
                <Link
                  to="/login"
                  className="block bg-foreground px-4 py-3 text-center text-xs uppercase tracking-widest text-background font-medium"
                >
                  Sign in
                </Link>
              </div>
            )}
          </aside>

          <section className="min-w-0">{children}</section>
        </div>
      </main>

      {/* Primary mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_oklch(0_0_0_/_0.06)] backdrop-blur lg:hidden"
        aria-label="Primary mobile navigation"
      >
        {[
          ["Home", "/", Home],
          ["Products", "/shop", Tag],
          ["Orders", "/account/orders", ShoppingBag],
          ["Profile", "/account/profile", UserRound],
          ["Settings", "/account/settings", Settings2],
        ].map(([label, to, Icon]) => (
          <Link
            key={label as string}
            to={to as never}
            activeProps={{ className: "text-foreground font-semibold" }}
            className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Icon className="h-[18px] w-[18px]" />
            <span>{label as string}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function AccountCard({
  title,
  description,
  to,
  children,
}: {
  title: string;
  description: string;
  to?: string;
  children?: ReactNode;
}) {
  const content = (
    <div className="flex min-h-32 items-start justify-between gap-4 border border-border p-6 transition-all hover:bg-secondary/60 hover:border-foreground/40 bg-card group">
      <div>
        <h3 className="font-display text-2xl group-hover:text-primary transition-colors">{title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{description}</p>
        {children}
      </div>
      <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
    </div>
  );
  return to ? <Link to={to as never} className="block">{content}</Link> : content;
}

export function ThemeOptions() {
  const { mode, setMode, accent, setAccent } = useTheme();
  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow mb-3">Theme Mode</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["light", "dark", "gold", "system"] as const).map((option) => {
            const selected =
              option === "gold"
                ? mode === "dark" && accent === "gold"
                : option === "dark"
                  ? mode === "dark" && accent !== "gold"
                  : mode === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  if (option === "gold") {
                    setMode("dark");
                    setAccent("gold");
                  } else {
                    setMode(option);
                  }
                }}
                className={`border p-4 text-left text-sm capitalize transition-all ${
                  selected ? "border-foreground bg-secondary font-medium shadow-sm" : "border-border hover:border-muted-foreground bg-card"
                }`}
                aria-pressed={selected}
              >
                {option === "gold" ? "Gold mode" : option}
                <span className="mt-1 block text-xs text-muted-foreground">
                  {option === "system"
                    ? "Follow device"
                    : option === "gold"
                      ? "Dark with gold accents"
                      : `${option} interface`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <div className="eyebrow mb-3">South African Accent Palette</div>
        <div className="flex gap-4 items-center">
          {[
            { id: "emerald", label: "Protea Green (Emerald)", color: "var(--sa-green)" },
            { id: "rose", label: "Cape Rose", color: "var(--sa-red)" },
            { id: "gold", label: "Witwatersrand Gold", color: "var(--sa-gold)" },
          ].map(({ id, label, color }) => (
            <button
              key={id}
              type="button"
              onClick={() => setAccent(id as any)}
              aria-pressed={accent === id}
              aria-label={label}
              className={`h-9 w-9 rounded-full border-2 transition-transform ${
                accent === id
                  ? "border-foreground scale-110 shadow-md ring-2 ring-primary/20"
                  : "border-transparent hover:scale-105 opacity-80 hover:opacity-100"
              }`}
              style={{
                backgroundColor: color,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
