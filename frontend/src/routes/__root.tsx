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
import { MessagingProvider } from "@/lib/messaging-store";
import { BrandStoriesProvider } from "@/lib/brand-stories-store";
import { autoExecuteCleanSlateMigration } from "@/lib/clean-slate";
import { isMaintenanceModeEnabled } from "@/lib/maintenance";
import { Wordmark } from "@/components/wordmark";

// Run clean slate migration on client load
if (typeof window !== "undefined") {
  autoExecuteCleanSlateMigration();
}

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
  head: () => {
    const googleVerification =
      typeof process !== "undefined" && process.env?.GOOGLE_SITE_VERIFICATION
        ? process.env.GOOGLE_SITE_VERIFICATION
        : undefined;

    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "FrashionCart S.A — Independent South African Fashion Brands, Curated" },
        {
          name: "description",
          content:
            "South Africa's premier multi-vendor fashion marketplace. Discover independent designers and master ateliers across womenswear, menswear, kidswear, footwear, and sports kits.",
        },
        {
          name: "keywords",
          content:
            "South African fashion, designer marketplace, luxury fashion South Africa, Johannesburg fashion designers, Cape Town clothing brands, local streetwear ZA, independent fashion designers, buy South African fashion online, ZAR clothing store, The Courier Guy fashion delivery",
        },
        { name: "author", content: "FrashionCart S.A" },
        { name: "application-name", content: "FrashionCart S.A." },
        { name: "apple-mobile-web-app-title", content: "FrashionCart" },
        { name: "theme-color", content: "#0a0a0a" },
        { name: "format-detection", content: "telephone=yes" },
        // South Africa Geographic Targeting
        { name: "geo.region", content: "ZA-GT" },
        { name: "geo.placename", content: "Johannesburg, South Africa" },
        { name: "geo.position", content: "-26.2041;28.0473" },
        { name: "ICBM", content: "-26.2041, 28.0473" },
        { name: "language", content: "English" },
        { httpEquiv: "content-language", content: "en-ZA" },
        // Search Engine Robots & Crawling
        {
          name: "robots",
          content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        {
          name: "googlebot",
          content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        // Google Search Console Verification (when configured)
        ...(googleVerification
          ? [{ name: "google-site-verification", content: googleVerification }]
          : []),
        // OpenGraph / Facebook / WhatsApp / LinkedIn
        { property: "og:site_name", content: "FrashionCart S.A." },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: "en_ZA" },
        { property: "og:url", content: "https://frashioncart.com" },
        {
          property: "og:title",
          content: "FrashionCart S.A — Independent South African Fashion Brands, Curated",
        },
        {
          property: "og:description",
          content:
            "South Africa's premier multi-vendor fashion marketplace. Discover independent designers across womenswear, menswear, footwear, and sports kits.",
        },
        { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: "FrashionCart S.A. Luxury Fashion Marketplace" },
        // Twitter Cards
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@frashioncart" },
        { name: "twitter:creator", content: "@frashioncart" },
        {
          name: "twitter:title",
          content: "FrashionCart S.A — Independent South African Fashion Brands, Curated",
        },
        {
          name: "twitter:description",
          content:
            "South Africa's premier multi-vendor fashion marketplace. Discover independent designers across womenswear, menswear, footwear, and sports kits.",
        },
        { name: "twitter:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
        {
          rel: "icon",
          href: "/images/logos/browser-favicon_16x16.png",
          type: "image/png",
          sizes: "16x16",
        },
        {
          rel: "icon",
          href: "/images/logos/desktop-favicon_32x32.png",
          type: "image/png",
          sizes: "32x32",
        },
        {
          rel: "apple-touch-icon",
          href: "/images/logos/app-icon_1024x1024.png",
          sizes: "1024x1024",
        },
        { rel: "canonical", href: "https://frashioncart.com" },
        { rel: "alternate", hrefLang: "en-za", href: "https://frashioncart.com" },
        { rel: "alternate", hrefLang: "x-default", href: "https://frashioncart.com" },
      ],
    };
  },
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
        logo: "https://frashioncart.com/images/brand-logo-full.png",
        description:
          "South African luxury multi-vendor fashion marketplace connecting discerning customers with independent designers and master ateliers.",
        email: "support@frashioncart.com",
        telephone: "+27-11-000-0000",
        address: {
          "@type": "PostalAddress",
          addressCountry: "ZA",
          addressLocality: "Johannesburg",
          addressRegion: "Gauteng",
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            telephone: "+27-11-000-0000",
            contactType: "customer service",
            email: "support@frashioncart.com",
            areaServed: "ZA",
            availableLanguage: ["English"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://frashioncart.com/#website",
        url: "https://frashioncart.com",
        name: "FrashionCart S.A.",
        publisher: { "@id": "https://frashioncart.com/#organization" },
        potentialAction: {
          "@type": "SearchAction",
          target: "https://frashioncart.com/shop?q={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en-ZA">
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
              try {
                if (!localStorage.getItem("frashioncart.clean_slate_2026_10_24_v1")) {
                  [
                    "frashioncart.products", "frashioncart.stock_overrides", "frashioncart.orders",
                    "frashioncart.local.user", "frashioncart.local.seller-applications", "frashioncart.local.reviews",
                    "frashioncart.admin.returns", "frashioncart.admin.tickets", "frashioncart.admin.payouts",
                    "frashioncart.admin.product_moderation", "frashioncart.admin.sent_emails", "frashioncart.cart",
                    "frashioncart.wishlist", "frashioncart.feedback"
                  ].forEach(function(k){ localStorage.removeItem(k); });
                  localStorage.setItem("frashioncart.admin.returns", "[]");
                  localStorage.setItem("frashioncart.admin.tickets", "[]");
                  localStorage.setItem("frashioncart.admin.payouts", "[]");
                  localStorage.setItem("frashioncart.products", "[]");
                  localStorage.setItem("frashioncart.orders", "[]");
                  localStorage.setItem("frashioncart.clean_slate_2026_10_24_v1", "true");
                }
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

function MaintenanceScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-8 text-center shadow-xl">
        <div className="mb-5 flex justify-center">
          <Wordmark size="lg" />
        </div>
        <div className="eyebrow mb-4 inline-block rounded-full border border-primary/40 px-3 py-1 text-primary">
          Scheduled Maintenance
        </div>
        <h1 className="font-display text-4xl font-medium">We&apos;ll be right back.</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          FrashionCart S.A. is currently offline while we perform essential updates and repairs
          across our storefront, seller tools, and checkout systems.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Thank you for your patience — we&apos;re working to restore full service shortly.
        </p>
        <div className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
          Need urgent assistance? Contact{" "}
          <a
            href="mailto:support@frashioncart.com"
            className="border-b border-primary/50 text-primary hover:border-primary"
          >
            support@frashioncart.com
          </a>
        </div>
      </div>
    </main>
  );
}

function RootComponent() {
  if (typeof window !== "undefined") {
    autoExecuteCleanSlateMigration();
  }
  const { queryClient } = Route.useRouteContext();
  if (isMaintenanceModeEnabled()) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <MaintenanceScreen />
        </ThemeProvider>
      </QueryClientProvider>
    );
  }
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
                      <MessagingProvider>
                        <BrandStoriesProvider>
                          <Outlet />
                        </BrandStoriesProvider>
                      </MessagingProvider>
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
