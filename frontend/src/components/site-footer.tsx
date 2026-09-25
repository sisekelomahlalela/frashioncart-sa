import { Link } from "@tanstack/react-router";
import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-background">
      <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Wordmark size="lg" />
            <p className="mt-4 text-sm text-muted-foreground max-w-xs">
              A curated marketplace for independent South African fashion brands.
            </p>
          </div>
          <div>
            <div className="eyebrow mb-4">Shop</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/shop" className="hover:opacity-60 transition-opacity">
                  All
                </Link>
              </li>
              <li>
                <Link to="/shop" hash="women" className="hover:opacity-60 transition-opacity">
                  Women
                </Link>
              </li>
              <li>
                <Link to="/shop" hash="men" className="hover:opacity-60 transition-opacity">
                  Men
                </Link>
              </li>
              <li>
                <Link to="/shop" hash="unisex" className="hover:opacity-60 transition-opacity">
                  Unisex
                </Link>
              </li>
              <li>
                <Link to="/brands" className="hover:opacity-60 transition-opacity">
                  Brands
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="eyebrow mb-4">Company</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/sell" className="hover:opacity-60 transition-opacity">
                  Become a seller
                </Link>
              </li>
              <li>
                <Link to="/seller" className="hover:opacity-60 transition-opacity">
                  Seller dashboard
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:opacity-60 transition-opacity">
                  Wishlist
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:opacity-60 transition-opacity">
                  About
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="eyebrow mb-4">Newsletter</div>
            <p className="text-sm text-muted-foreground mb-3">The new arrivals, once a week.</p>
            <form
              className="flex border-b border-foreground/20 opacity-50 cursor-not-allowed"
              onSubmit={(e) => e.preventDefault()}
            >
              <label className="sr-only" htmlFor="footer-email">
                Email address
              </label>
              <input
                id="footer-email"
                placeholder="Coming soon"
                disabled
                className="w-full bg-transparent py-2 text-sm outline-none cursor-not-allowed"
              />
              <button disabled className="text-sm tracking-wider uppercase cursor-not-allowed">
                Join
              </button>
            </form>
          </div>
        </div>
        <div className="mt-16 flex flex-col-reverse gap-4 border-t border-border pt-6 text-xs text-muted-foreground md:flex-row md:justify-between">
          <div>© {new Date().getFullYear()} FrashionCart S.A. Shipped across South Africa.</div>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:opacity-60 transition-opacity">
              Privacy
            </Link>
            <Link to="/terms" className="hover:opacity-60 transition-opacity">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
