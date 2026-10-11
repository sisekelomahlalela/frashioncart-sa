import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { CartProvider } from "@/lib/cart-store";
import { AuthProvider } from "@/lib/auth-store";
import { ProductsProvider } from "@/lib/products-store";
import { WishlistProvider } from "@/lib/wishlist-store";
import { ThemeProvider } from "@/lib/theme-store";
import { OrdersProvider } from "@/lib/orders-store";
import { AdminProvider } from "@/lib/admin-store";
import { EmailCentreProvider } from "@/lib/email-store";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="eyebrow mb-3">404 · Not found</div>
        <h1 className="font-display text-7xl">Lost thread.</h1>
        <p className="mt-4 text-sm text-muted-foreground">This page couldn't be found.</p>
        <Link
          to="/"
          className="mt-6 inline-block border-b border-foreground pb-1 text-sm tracking-widest uppercase"
        >
          Return home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="eyebrow mb-3">Something interrupted the stitching</div>
        <h1 className="font-display text-3xl">Something went wrong.</h1>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="border border-foreground px-4 py-2 text-sm tracking-widest uppercase"
          >
            Try again
          </button>
          <a href="/" className="border border-border px-4 py-2 text-sm tracking-widest uppercase">
            Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "FrashionCart S.A — Independent fashion brands, curated in South Africa" },
      {
        name: "description",
        content: "A multi-vendor marketplace for independent South African fashion brands.",
      },
      { name: "author", content: "FrashionCart S.A" },
      { property: "og:title", content: "FrashionCart S.A — Independent fashion brands, curated" },
      {
        property: "og:description",
        content: "A multi-vendor marketplace for independent South African fashion brands.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "canonical", href: "https://frashioncart.com" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://frashioncart.com/#organization",
        name: "FrashionCart S.A.",
        url: "https://frashioncart.com",
        description:
          "South African luxury multi-vendor fashion marketplace connecting discerning customers with independent designers and master ateliers.",
        email: "support@frashioncart.com",
        address: {
          "@type": "PostalAddress",
          addressCountry: "ZA",
          addressLocality: "Johannesburg",
          addressRegion: "Gauteng",
        },
      },
      {
        "@type": "WebSite",
        "@id": "https://frashioncart.com/#website",
        url: "https://frashioncart.com",
        name: "FrashionCart S.A.",
        publisher: { "@id": "https://frashioncart.com/#organization" },
        potentialAction: {
          "@type": "SearchAction",
          target: "https://frashioncart.com/shop?search={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var p = JSON.parse(localStorage.getItem("frashioncart.preferences") || "{}");
                var m = p.mode || "light";
                var isDark = m === "dark" || (m === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
                var el = document.documentElement;
                el.classList.toggle("dark", isDark);
                el.classList.toggle("light", !isDark);
                if (p.accent) el.setAttribute("data-accent", p.accent);
                if (p.largeText) el.classList.add("large-text");
                if (p.highContrast) el.classList.add("high-contrast");
                if (p.reducedMotion) el.classList.add("reduced-motion");
              } catch(e) {}
            })();`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <EmailCentreProvider>
            <ProductsProvider>
              <WishlistProvider>
                <CartProvider>
                  <OrdersProvider>
                    <AdminProvider>
                      <Outlet />
                    </AdminProvider>
                  </OrdersProvider>
                </CartProvider>
              </WishlistProvider>
            </ProductsProvider>
          </EmailCentreProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
