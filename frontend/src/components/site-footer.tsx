import { Link } from "@tanstack/react-router";
import { Wordmark } from "./wordmark";
import { Instagram, ArrowUpRight } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-32 border-t border-border bg-background">
      <div className="mx-auto max-w-[1440px] px-6 py-16 md:px-10">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Wordmark size="lg" />
            <p className="mt-4 text-sm text-muted-foreground max-w-xs leading-relaxed">
              A curated marketplace for independent South African fashion brands.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <a
                href="https://www.instagram.com/frashioncart_s.a"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="FrashionCart on Instagram"
                className="p-2 border border-border rounded-sm text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
              >
                <Instagram className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://www.tiktok.com/@frashioncart.s.a"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="FrashionCart on TikTok"
                className="p-2 border border-border rounded-sm text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Shop */}
          <div>
            <div className="eyebrow mb-5">Shop</div>
            <ul className="space-y-3 text-sm">
              {[
                { to: "/shop" as const, label: "All pieces" },
                { to: "/shop" as const, hash: "women", label: "Women" },
                { to: "/shop" as const, hash: "men", label: "Men" },
                { to: "/shop" as const, hash: "unisex", label: "Unisex" },
                { to: "/brands" as const, label: "Brands" },
              ].map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    hash={"hash" in link ? link.hash : undefined}
                    className="text-muted-foreground hover:text-foreground transition-colors duration-150"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <div className="eyebrow mb-5">Company</div>
            <ul className="space-y-3 text-sm">
              {[
                { to: "/sell" as const, label: "Become a seller" },
                { to: "/seller" as const, label: "Seller dashboard" },
                { to: "/about" as const, label: "About" },
                { to: "/wishlist" as const, label: "Wishlist" },
              ].map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-muted-foreground hover:text-foreground transition-colors duration-150"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <div className="eyebrow mb-5">Newsletter</div>
            <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
              New arrivals and stories, once a week.
            </p>
            <div className="relative opacity-50 cursor-not-allowed">
              <form
                className="flex items-center border-b border-foreground/25"
                onSubmit={(e) => e.preventDefault()}
              >
                <label className="sr-only" htmlFor="footer-email">
                  Email address
                </label>
                <input
                  id="footer-email"
                  placeholder="Coming soon"
                  disabled
                  className="flex-1 bg-transparent py-2 text-sm outline-none text-muted-foreground cursor-not-allowed placeholder:text-muted-foreground/60"
                />
                <button disabled className="shrink-0 p-1 text-muted-foreground cursor-not-allowed">
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-16 flex flex-col-reverse gap-4 border-t border-border pt-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <div>© {new Date().getFullYear()} FrashionCart S.A. Shipped across South Africa.</div>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
