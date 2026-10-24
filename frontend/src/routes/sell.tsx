import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ArrowRight, Check, Store } from "lucide-react";
import brand1 from "@/assets/brand1.jpg";

export const Route = createFileRoute("/sell")({
  head: () => ({
    meta: [
      { title: "Sell on FrashionCart S.A. — Launch Your Designer Storefront" },
      {
        name: "description",
        content:
          "Open an official storefront on FrashionCart S.A. Reach South Africa's premier fashion patrons and keep 90% of every sale with automated Courier Guy collection.",
      },
      { property: "og:title", content: "Sell on FrashionCart S.A. — Launch Your Designer Storefront" },
      { property: "og:description", content: "Open a storefront and keep 90% of every sale. Nationwide South African distribution." },
      { property: "og:url", content: "https://frashioncart.com/sell" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://frashioncart.com/images/brand-logo-full.jpg" },
      { property: "og:locale", content: "en_ZA" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/sell" }],
  }),
  component: Sell,
});

function Sell() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="mx-auto max-w-[1440px] grid gap-12 px-6 py-20 md:grid-cols-2 md:px-10 md:py-32">
        <div className="flex flex-col justify-center">
          <div className="eyebrow mb-4 text-primary">For designers</div>
          <h1 className="font-display text-5xl md:text-7xl leading-[1.02]">
            Sell your label on <em className="italic font-light text-primary">FrashionCart.</em>
          </h1>
          <p className="mt-8 text-base leading-relaxed text-muted-foreground max-w-md">
            A curated marketplace built for South Africa's independent fashion community. List your
            pieces, manage inventory, and ship on your terms — we handle discovery, checkout and
            payments.
          </p>

          <div className="mt-10 space-y-4">
            {[
              "Keep 90% of every sale — FrashionCart takes a flat 10%",
              "You control inventory, pricing and fulfilment",
              "Payouts weekly, in ZAR, directly to your account",
              "Dedicated onboarding + brand page",
            ].map((t) => (
              <div key={t} className="flex items-start gap-3 text-sm">
                <Check className="h-4 w-4 mt-0.5 shrink-0 text-primary" /> <span>{t}</span>
              </div>
            ))}
          </div>

          <Link to="/seller/onboarding" className="btn-primary mt-12 w-fit px-8 py-4 text-[12px]">
            <Store className="h-4 w-4" /> Open a storefront{" "}
            <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </Link>
        </div>
        <div className="aspect-[3/4] overflow-hidden bg-muted relative group">
          <img
            src={brand1}
            alt="Independent designers"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/20 to-transparent" />
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-6 py-24 md:px-10 border-t border-border">
        <div className="eyebrow mb-3 text-primary">How it works</div>
        <h2 className="font-display text-4xl md:text-5xl mb-16">Four steps, one afternoon.</h2>
        <div className="grid gap-10 md:grid-cols-4">
          {[
            ["01", "Apply", "Tell us about your label. We review within 3 business days."],
            ["02", "Onboard", "Set up your brand page, upload lookbook, connect payouts."],
            ["03", "List", "Add products, sizes and inventory from your dashboard."],
            ["04", "Ship & earn", "Fulfil orders on your terms. Payouts every Friday."],
          ].map(([n, t, d]) => (
            <div key={n} className="group cursor-default">
              <div className="font-display text-4xl text-primary/30 transition-colors group-hover:text-primary">
                {n}
              </div>
              <div className="mt-4 font-medium text-lg">{t}</div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-primary text-primary-foreground py-20 px-6 md:px-10">
        <div className="mx-auto max-w-[1440px] text-center">
          <h2 className="font-display text-4xl md:text-5xl mb-6">Ready to reach new customers?</h2>
          <p className="text-primary-foreground/80 mb-10 max-w-xl mx-auto">
            Join the community of South African designers growing their brands on FrashionCart.
          </p>
          <Link
            to="/seller/onboarding"
            className="inline-flex items-center gap-3 bg-background text-foreground px-8 py-4 text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-background/90 transition-colors"
          >
            Start selling <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
