import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ArrowRight, ShieldCheck, Sparkles, Store, Users } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About FrashionCart S.A. — Elevating South African Independent Fashion" },
      {
        name: "description",
        content:
          "Learn about FrashionCart S.A., South Africa's premier multi-vendor fashion house connecting discerning shoppers with independent designers, makers, and master ateliers.",
      },
      { property: "og:title", content: "About FrashionCart S.A. — Elevating South African Independent Fashion" },
      {
        property: "og:description",
        content:
          "Connecting discerning fashion patrons with independent South African designers and master ateliers.",
      },
      { property: "og:url", content: "https://frashioncart.com/about" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      { property: "og:locale", content: "en_ZA" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/about" }],
  }),
  component: About,
});

function About() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-[1280px] px-6 py-16 md:px-10 md:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="eyebrow mb-4 text-primary">Heritage & Vision</div>
              <h1 className="font-display text-4xl leading-[1.05] sm:text-5xl md:text-6xl">
                Independent South African fashion,{" "}
                <em className="font-light italic text-primary">elevated.</em>
              </h1>
              <p className="mt-6 text-base leading-relaxed text-muted-foreground md:text-lg">
                FrashionCart S.A. is a luxury multi-vendor fashion house and digital marketplace founded to celebrate South Africa’s finest independent designers, artisans, and contemporary ateliers.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/shop" className="btn-primary">
                  Explore Collections <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/sell" className="btn-secondary">
                  Join as Designer <Store className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="flex justify-center lg:col-span-5">
              <div className="relative overflow-hidden rounded-sm border border-border bg-card p-6 shadow-xl max-w-sm w-full text-center">
                <img
                  src="/images/brand-logo-full.jpg"
                  alt="FrashionCart Official Logo"
                  className="mx-auto w-full max-h-48 object-contain rounded-xs bg-white p-4 drop-shadow-md"
                />
                <div className="mt-6 border-t border-border pt-4">
                  <div className="font-display text-xl font-semibold tracking-wide">
                    FRASHIONCART S.A.
                  </div>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    !KE E: /XARRA //KE
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pillars Section */}
        <section className="border-t border-border bg-muted/30 py-20 px-6 md:px-10">
          <div className="mx-auto max-w-[1280px]">
            <div className="eyebrow mb-3 text-primary">The FrashionCart Standard</div>
            <h2 className="font-display text-3xl md:text-4xl mb-12">Curated for discerning tastes</h2>

            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              <div className="border border-border bg-card p-8 rounded-sm">
                <Sparkles className="h-6 w-6 text-primary mb-4" />
                <h3 className="font-display text-xl mb-2">Authentic Craftsmanship</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Every label on FrashionCart is hand-vetted for design integrity, ethical production, and premium tailoring.
                </p>
              </div>

              <div className="border border-border bg-card p-8 rounded-sm">
                <Users className="h-6 w-6 text-primary mb-4" />
                <h3 className="font-display text-xl mb-2">Empowering Local Labels</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  We empower homegrown South African designers with global-grade commerce technology while preserving their creative autonomy.
                </p>
              </div>

              <div className="border border-border bg-card p-8 rounded-sm">
                <ShieldCheck className="h-6 w-6 text-primary mb-4" />
                <h3 className="font-display text-xl mb-2">Seamless & Secure Commerce</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Transparent pricing in ZAR, flexible payment channels (Card, Instant EFT, Cash on Delivery), and nationwide courier delivery.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
