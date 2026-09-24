import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { useProducts } from "@/lib/products-store";
import { useEffect, useMemo, useState } from "react";
import heroImg from "@/assets/hero.jpg";
import brand1 from "@/assets/brand1.jpg";
import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";
import p6 from "@/assets/p6.jpg";
import { ArrowRight, ArrowUpRight, ShoppingCart, Sparkles, WandSparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FrashionCart S.A — Independent South African fashion brands" },
      {
        name: "description",
        content:
          "Discover independent South African designers across womenswear, menswear, and footwear.",
      },
    ],
  }),
  component: Landing,
});

const prompts = [
  "search in FrashionCart",
  "find your next style",
  "discover independent designers",
  "explore South African fashion",
  "what are you looking for?",
];
const categories = [
  { title: "Women", note: "Quiet confidence", image: p1, hash: "women" },
  { title: "Men", note: "Modern tailoring", image: p2, hash: "men" },
  { title: "Unisex", note: "Made for expression", image: p6, hash: "unisex" },
  { title: "Accessories", note: "The finishing touch", image: p4, hash: "" },
];

function Landing() {
  const { all } = useProducts();
  const [promptIndex, setPromptIndex] = useState(0);
  const [question, setQuestion] = useState("");
  const [assistantReply, setAssistantReply] = useState("");
  useEffect(() => {
    const id = window.setInterval(
      () => setPromptIndex((value) => (value + 1) % prompts.length),
      3600,
    );
    return () => window.clearInterval(id);
  }, []);
  const featuredPieces = useMemo(() => all.slice(0, 4), [all]);
  const labels = useMemo(() => Array.from(new Set(all.map((product) => product.brand))), [all]);
  const askAssistant = (value = question) => {
    const clean = value.trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    const direction = lower.includes("wedding")
      ? "For a wedding, begin with refined tailoring or a fluid silhouette, then let one considered accessory do the talking."
      : lower.includes("minimal")
        ? "Minimal style starts with a precise shape, an elevated natural fabric, and a restrained palette."
        : lower.includes("summer")
          ? "For a summer evening, look for breathable texture, an easy layer, and a silhouette that moves with you."
          : lower.includes("trend")
            ? "The strongest direction is thoughtful dressing: tactile materials, softened tailoring, and pieces made to keep."
            : "Start with a point of view. I can help you explore pieces, labels, and silhouettes that feel like you.";
    setAssistantReply(direction);
  };
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="relative mx-auto max-w-[1540px] px-4 pt-4 md:px-8 md:pt-8">
          <div className="relative isolate grid min-h-[760px] overflow-hidden bg-foreground md:grid-cols-[.9fr_1.1fr]">
            <div className="relative z-10 flex flex-col justify-between p-7 text-background sm:p-10 md:p-14">
              <div className="eyebrow text-background/60">
                A digital fashion destination · South Africa
              </div>
              <div className="max-w-xl py-14 md:py-20">
                <h1 className="font-display text-6xl leading-[.88] tracking-[-.045em] sm:text-7xl lg:text-[6.8rem]">
                  The new ateliers of South Africa.
                </h1>
                <p className="mt-8 max-w-sm text-sm leading-7 text-background/70 md:text-base">
                  Discover the independent voices shaping how South Africa dresses now.
                </p>
                <Link
                  to="/shop"
                  className="mt-9 inline-flex items-center gap-3 border-b border-background pb-2 text-[11px] uppercase tracking-[.22em] transition-opacity hover:opacity-60"
                >
                  Enter the edit <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[.18em] text-background/55">
                <span className="h-px w-12 bg-background/45" /> Scroll to discover
              </div>
            </div>
            <div className="relative min-h-[380px] overflow-hidden md:min-h-0">
              <img
                src={heroImg}
                alt="FrashionCart editorial campaign"
                className="h-full w-full object-cover object-center transition-transform duration-[2s] hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-foreground/45 via-transparent to-transparent md:hidden" />
              <div className="absolute bottom-7 right-7 max-w-[170px] border-l border-background/70 pl-3 text-[10px] uppercase leading-5 tracking-[.18em] text-background sm:bottom-10 sm:right-10">
                A considered wardrobe begins with a story.
              </div>
            </div>
          </div>
        </section>

        <section id="discover" className="scroll-mt-20 px-4 py-16 md:px-8 md:py-28">
          <div className="mx-auto max-w-[1240px]">
            <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <div className="eyebrow mb-3">Discover differently</div>
                <h2 className="font-display text-5xl leading-none md:text-6xl">
                  Ask fashion anything.
                </h2>
              </div>
              <p className="max-w-xs text-sm leading-6 text-muted-foreground">
                A new way to find the labels, pieces and possibilities that belong in your world.
              </p>
            </div>
            <div className="border border-foreground bg-[#e8dec9] p-3 shadow-[10px_10px_0_var(--color-foreground)] md:p-5">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  askAssistant();
                }}
                className="flex items-center gap-3 border-b border-foreground/35 bg-background px-4 py-3 md:px-5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground text-background">
                  <ShoppingCart className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <label htmlFor="fashion-search" className="sr-only">
                    Ask FrashionCart AI
                  </label>
                  <input
                    id="fashion-search"
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder={prompts[promptIndex]}
                    className="w-full bg-transparent py-2 text-base outline-none placeholder:text-foreground/65 md:text-lg"
                  />
                </div>
                <button
                  type="submit"
                  aria-label="Ask FrashionCart AI"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </form>
              <div className="flex flex-col gap-4 px-2 pb-2 pt-5 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap gap-2">
                  {[
                    "Wedding guest dressing",
                    "Minimalist styles",
                    "A summer evening",
                    "Build an outfit",
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setQuestion(item);
                        askAssistant(item);
                      }}
                      className="border border-foreground/25 px-3 py-2 text-[10px] uppercase tracking-[.15em] transition-colors hover:bg-foreground hover:text-background"
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[.16em] text-foreground/70">
                  <WandSparkles className="h-3.5 w-3.5" /> FrashionCart AI
                </div>
              </div>
              {assistantReply && (
                <div
                  aria-live="polite"
                  className="mx-2 mt-1 flex flex-col gap-4 border-t border-foreground/20 px-2 py-5 md:flex-row md:items-center md:justify-between"
                >
                  <p className="max-w-2xl font-display text-2xl leading-tight">{assistantReply}</p>
                  <Link
                    to="/shop"
                    className="shrink-0 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.18em] underline underline-offset-4"
                  >
                    Explore the edit <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border-y border-border py-16 md:py-24">
          <div className="mx-auto max-w-[1540px] px-4 md:px-8">
            <div className="mb-8 flex items-end justify-between">
              <div>
                <div className="eyebrow mb-3">Find your perspective</div>
                <h2 className="font-display text-5xl md:text-6xl">Explore the wardrobe.</h2>
              </div>
              <Link
                to="/shop"
                className="hidden text-[10px] uppercase tracking-[.18em] underline underline-offset-4 md:block"
              >
                All pieces
              </Link>
            </div>
          </div>
          <div className="flex gap-3 overflow-x-auto px-4 pb-2 md:gap-5 md:px-8 [scrollbar-width:none]">
            {categories.map((category) => (
              <Link
                key={category.title}
                to="/shop"
                hash={category.hash || undefined}
                className="group relative block h-[430px] min-w-[250px] overflow-hidden sm:min-w-[310px] md:h-[520px] md:min-w-[350px]"
              >
                <img
                  src={category.image}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/5 to-transparent" />
                <div className="absolute bottom-0 left-0 p-6 text-background">
                  <div className="eyebrow mb-2 text-background/65">{category.note}</div>
                  <h3 className="font-display text-4xl">{category.title}</h3>
                  <span className="mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.18em] opacity-0 transition-opacity group-hover:opacity-100">
                    Explore <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-[1540px] gap-10 px-4 py-20 md:grid-cols-[.82fr_1.18fr] md:px-8 md:py-32">
          <div className="flex flex-col justify-between">
            <div>
              <div className="eyebrow mb-4">Independent designers</div>
              <h2 className="font-display text-5xl leading-[.95] md:text-7xl">
                The names
                <br />
                to know now.
              </h2>
            </div>
            <p className="mt-8 max-w-sm text-sm leading-7 text-muted-foreground">
              Meet the labels bringing a fresh, local point of view to the global conversation.
            </p>
            <Link
              to="/brands"
              className="mt-8 inline-flex w-fit items-center gap-3 border-b border-foreground pb-2 text-[10px] uppercase tracking-[.18em]"
            >
              Meet the ateliers <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="relative min-h-[420px] overflow-hidden sm:min-h-[600px]">
              <img
                src={brand1}
                alt="Independent South African designer"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-5 top-5 bg-background px-3 py-2 text-[10px] uppercase tracking-[.15em]">
                From the atelier
              </span>
            </div>
            <div className="flex flex-col justify-center border-y border-border py-8 sm:border-y-0 sm:border-l sm:px-8">
              <Sparkles className="mb-6 h-5 w-5 text-[color:var(--sa-gold)]" />
              <p className="font-display text-3xl leading-tight md:text-4xl">
                Design with an unmistakable sense of place.
              </p>
              <div className="mt-10 space-y-4">
                {labels.map((label) => (
                  <Link
                    key={label}
                    to="/brands"
                    className="flex items-center justify-between border-b border-border pb-3 text-sm transition-opacity hover:opacity-50"
                  >
                    <span>{label}</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-foreground py-20 text-background md:py-28">
          <div className="mx-auto max-w-[1540px] px-4 md:px-8">
            <div className="mb-10 grid gap-5 md:grid-cols-2 md:items-end">
              <div>
                <div className="eyebrow mb-3 text-background/55">The FrashionCart edit</div>
                <h2 className="font-display text-5xl leading-none md:text-6xl">
                  Pieces with a point of view.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-background/65">
                An evolving selection of objects, silhouettes and makers worth spending time with.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
              {featuredPieces.map((piece) => (
                <Link
                  key={piece.id}
                  to="/product/$id"
                  params={{ id: piece.id }}
                  className="group block"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-background/10">
                    <img
                      src={piece.image}
                      alt={piece.name}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <span className="absolute bottom-3 left-3 text-[10px] uppercase tracking-[.16em] text-background opacity-0 transition-opacity group-hover:opacity-100">
                      View piece
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="text-[10px] uppercase tracking-[.16em] text-background/55">
                      {piece.brand}
                    </div>
                    <div className="mt-1 text-sm">{piece.name}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section id="catalogue" className="mx-auto max-w-[1540px] px-4 py-20 md:px-8 md:py-32">
          <div className="mb-10 flex flex-col gap-5 border-b border-border pb-7 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="eyebrow mb-3">The complete catalogue</div>
              <h2 className="font-display text-5xl leading-none md:text-6xl">
                All the pieces, in one place.
              </h2>
            </div>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">
              Explore every available piece with its price, colours and sizes.
            </p>
          </div>
          {all.length === 0 ? (
            <div className="py-16 text-sm text-muted-foreground">
              The catalogue is being prepared.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
              {all.map((product) => (
                <ProductCard key={product.id} product={product} showSizes />
              ))}
            </div>
          )}
        </section>

        <section className="mx-auto max-w-[1540px] px-4 py-20 md:px-8 md:py-32">
          <div className="mb-9">
            <div className="eyebrow mb-3">Style stories</div>
            <h2 className="font-display text-5xl md:text-6xl">A slower way to scroll.</h2>
          </div>
          <div className="grid gap-px bg-border md:grid-cols-3">
            <Story
              title="The Edit"
              copy="A considered guide to silhouettes that work beyond one occasion."
              image={p4}
            />
            <Story
              title="How to wear it"
              copy="An exercise in contrast: soft structure, sharp detail, and ease."
              image={p2}
            />
            <Story
              title="From the atelier"
              copy="The makers, materials and moments behind a new local language of dress."
              image={brand1}
            />
          </div>
        </section>
        <section className="mx-auto max-w-[1540px] px-4 pb-20 md:px-8 md:pb-32">
          <div className="relative overflow-hidden bg-[#d3b579] px-7 py-16 md:px-16 md:py-24">
            <div className="absolute right-0 top-0 font-display text-[15rem] leading-none text-foreground/5 md:text-[24rem]">
              F
            </div>
            <div className="relative max-w-2xl">
              <div className="eyebrow mb-4 text-foreground/65">For independent labels</div>
              <h2 className="font-display text-5xl leading-[.95] md:text-7xl">
                A home for what’s next.
              </h2>
              <p className="mt-7 max-w-lg text-sm leading-7 text-foreground/75">
                Bring your collection into a marketplace built for discovery, conversation and
                considered fashion.
              </p>
              <Link
                to="/sell"
                className="mt-9 inline-flex items-center gap-3 bg-foreground px-5 py-3 text-[10px] uppercase tracking-[.18em] text-background"
              >
                Sell on FrashionCart <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Story({ title, copy, image }: { title: string; copy: string; image: string }) {
  return (
    <article className="group relative min-h-[430px] overflow-hidden bg-background p-6 md:min-h-[520px] md:p-8">
      <img
        src={image}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-700 group-hover:scale-105 group-hover:opacity-100"
      />
      <div className="absolute inset-0 bg-foreground/55 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="eyebrow transition-colors group-hover:text-background/65">Journal</div>
        <div>
          <h3 className="font-display text-4xl transition-colors group-hover:text-background">
            {title}
          </h3>
          <p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground transition-colors group-hover:text-background/80">
            {copy}
          </p>
          <span className="mt-6 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.16em] underline underline-offset-4 group-hover:text-background">
            Read story <ArrowRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </article>
  );
}
