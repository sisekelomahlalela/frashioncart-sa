import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-store";
import { useTheme, type ThemeMode } from "@/lib/theme-store";
import {
  Bell,
  ChevronRight,
  Grid2X2,
  Heart,
  Home,
  LogOut,
  Search,
  ShoppingBag,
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
      ["Returns", "/account/returns"],
      ["Invoices", "/account/invoices"],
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
      ["App settings", "/account/settings/appearance"],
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
            <Link to="/shop" className="hidden hover:opacity-60 md:inline">
              Shop
            </Link>
            <button type="button" aria-label="Search" className="hover:opacity-60">
              <Search className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Notifications" className="hover:opacity-60">
              <Bell className="h-5 w-5" />
            </button>
            <Link to="/wishlist" aria-label="Wishlist">
              <Heart className="h-5 w-5" />
            </Link>
            <Link to="/cart" aria-label="Cart">
              <ShoppingBag className="h-5 w-5" />
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-5 py-8 md:px-10 md:py-14">
        <div className="mb-10 flex items-end justify-between gap-5 border-b border-border pb-8">
          <div>
            <div className="eyebrow mb-3">Account</div>
            <h1 className="font-display text-4xl md:text-6xl">{title}</h1>
          </div>
          {user && (
            <button
              onClick={async () => {
                await logout();
                navigate({ to: "/" });
              }}
              className="hidden items-center gap-2 text-xs uppercase tracking-widest hover:opacity-60 md:flex"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
          )}
        </div>
        <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside className="lg:sticky lg:top-6 lg:self-start" aria-label="Account navigation">
            <div className="mb-6 border border-border p-5">
              {user ? (
                <>
                  <div className="grid h-12 w-12 place-items-center bg-secondary font-display text-2xl">
                    {user.firstName[0] || "F"}
                  </div>
                  <div className="mt-4 font-medium">
                    {user.firstName} {user.lastName}
                  </div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">{user.email}</div>
                  <Link
                    to="/account/profile"
                    className="mt-4 inline-block text-xs uppercase tracking-widest underline underline-offset-4"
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
                  <nav className="divide-y divide-border border-y border-border">
                    {group.items.map(([label, to]) => (
                      <Link
                        key={to}
                        to={to as never}
                        activeProps={{ className: "bg-secondary" }}
                        className="flex min-h-11 items-center justify-between px-3 text-sm hover:bg-secondary"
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
                onClick={async () => {
                  await logout();
                  navigate({ to: "/" });
                }}
                className="mt-8 flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground md:hidden"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            ) : (
              <div className="mt-8 space-y-3">
                <Link
                  to="/login"
                  className="block bg-foreground px-4 py-3 text-center text-xs uppercase tracking-widest text-background"
                >
                  Sign in
                </Link>
                <p className="text-center text-xs text-muted-foreground">
                  New here?{" "}
                  <Link to="/signup" className="text-foreground underline underline-offset-4">
                    Create an account
                  </Link>
                </p>
              </div>
            )}
          </aside>
          <section>{children}</section>
        </div>
      </main>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Primary mobile navigation"
      >
        {[
          ["Home", "/", Home],
          ["Categories", "/shop", Grid2X2],
          ["Deals", "/shop", Tag],
          ["Wishlist", "/wishlist", Heart],
          ["Account", "/account", UserRound],
        ].map(([label, to, Icon]) => (
          <Link
            key={label as string}
            to={to as never}
            activeProps={{ className: "text-foreground" }}
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground"
          >
            <Icon className="h-4 w-4" />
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
    <div className="flex min-h-32 items-start justify-between gap-4 border border-border p-5 transition-colors hover:bg-secondary">
      <div>
        <h3 className="font-display text-2xl">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        {children}
      </div>
      <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
    </div>
  );
  return to ? <Link to={to as never}>{content}</Link> : content;
}

export function ThemeOptions() {
  const { mode, setMode, accent, setAccent } = useTheme();
  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow mb-3">Theme Mode</div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(["light", "dark", "system"] as ThemeMode[]).map((option) => (
            <button
              key={option}
              onClick={() => setMode(option)}
              className={`border p-4 text-left text-sm capitalize ${mode === option ? "border-foreground bg-secondary" : "border-border"}`}
              aria-pressed={mode === option}
            >
              {option}
              <span className="mt-1 block text-xs text-muted-foreground">
                {option === "system" ? "Follow device" : `${option} interface`}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="eyebrow mb-3">Accent Color</div>
        <div className="flex gap-4">
          {(["emerald", "rose", "gold"] as const).map((color) => (
            <button
              key={color}
              onClick={() => setAccent(color)}
              aria-pressed={accent === color}
              aria-label={color}
              className={`h-8 w-8 rounded-full border-2 transition-transform ${
                accent === color
                  ? "border-foreground scale-110"
                  : "border-transparent hover:scale-105"
              }`}
              style={{
                backgroundColor:
                  color === "emerald"
                    ? "var(--sa-green)"
                    : color === "rose"
                      ? "var(--sa-red)"
                      : "var(--sa-gold)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
