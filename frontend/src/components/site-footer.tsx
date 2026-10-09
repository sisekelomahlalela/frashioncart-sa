import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Wordmark } from "./wordmark";
import {
  Instagram,
  ArrowUpRight,
  Check,
  LoaderCircle,
  MessageCircle,
  MessageSquareText,
  Send,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type FeedbackType = "Complaint" | "Suggestion" | "Compliment";

export function SiteFooter() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("Suggestion");
  const [feedbackName, setFeedbackName] = useState("");
  const [feedbackEmail, setFeedbackEmail] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [feedbackError, setFeedbackError] = useState("");

  const whatsappHref = `https://wa.me/918143358369?text=${encodeURIComponent(
    `Hi FrashionCart, I have a ${feedbackType.toLowerCase()}.\n\n${feedbackMessage.trim() || "I'd like to share feedback."}`,
  )}`;

  const submitFeedback = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (feedbackStatus === "sending") return;
    setFeedbackError("");
    setFeedbackStatus("sending");
    try {
      const key = "frashioncart.local.feedback";
      const stored = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
        type: FeedbackType;
        name: string;
        email: string;
        message: string;
        createdAt: string;
      }>;
      stored.push({
        type: feedbackType,
        name: feedbackName,
        email: feedbackEmail,
        message: feedbackMessage,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(key, JSON.stringify(stored));
      setFeedbackStatus("sent");
      setFeedbackMessage("");
      setFeedbackName("");
      setFeedbackEmail("");
    } catch (error) {
      setFeedbackError(
        error instanceof Error
          ? error.message
          : "We could not save your feedback in this browser. Please try again.",
      );
      setFeedbackStatus("idle");
    }
  };

  return (
    <footer className="mt-32 border-t border-border bg-background">
      <div className="mx-auto max-w-[1440px] px-6 py-16 md:px-10">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-12 lg:gap-8 xl:gap-12">
          {/* Brand */}
          <div className="sm:col-span-2 md:col-span-4 lg:col-span-4">
            <div className="inline-block max-w-full">
              <Wordmark size="lg" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground max-w-sm leading-relaxed">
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
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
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
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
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

          {/* Feedback */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
            <div className="eyebrow mb-5">Feedback</div>
            <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
              Tell us how we can make your FrashionCart experience better.
            </p>
            <button
              type="button"
              onClick={() => {
                setFeedbackStatus("idle");
                setFeedbackError("");
                setFeedbackOpen(true);
              }}
              className="inline-flex min-h-10 items-center gap-2 border border-border px-3 py-2 text-xs transition-colors hover:border-primary hover:text-primary"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Complaints &amp; Feedback
            </button>
          </div>

          {/* Newsletter */}
          <div className="sm:col-span-1 md:col-span-1 lg:col-span-2">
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

      <Dialog
        open={feedbackOpen}
        onOpenChange={(open) => {
          if (feedbackStatus !== "sending") setFeedbackOpen(open);
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto border-border bg-background p-5 sm:p-8">
          {feedbackStatus === "sent" ? (
            <div className="py-5 text-center">
              <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                <Check className="h-5 w-5" />
              </div>
              <DialogHeader className="items-center">
                <DialogTitle className="font-display text-3xl font-normal">Thank you.</DialogTitle>
                <DialogDescription className="mt-2 max-w-sm leading-relaxed">
                  Your feedback has been saved in this browser. It has not been sent to our team.
                </DialogDescription>
              </DialogHeader>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="btn-primary mt-7 min-h-11 justify-center px-8"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <DialogHeader className="pr-8 text-left">
                <div className="eyebrow text-primary">We’re listening</div>
                <DialogTitle className="font-display text-3xl font-normal">
                  Share a thought.
                </DialogTitle>
                <DialogDescription className="leading-relaxed">
                  Your note goes directly to the FrashionCart team.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={submitFeedback} className="mt-2 space-y-4">
                <div>
                  <label
                    htmlFor="feedback-type"
                    className="mb-1.5 block text-xs text-muted-foreground"
                  >
                    Feedback type
                  </label>
                  <select
                    id="feedback-type"
                    value={feedbackType}
                    onChange={(event) => setFeedbackType(event.target.value as FeedbackType)}
                    className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                  >
                    <option>Complaint</option>
                    <option>Suggestion</option>
                    <option>Compliment</option>
                  </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="feedback-name"
                      className="mb-1.5 block text-xs text-muted-foreground"
                    >
                      Name <span className="opacity-60">(optional)</span>
                    </label>
                    <input
                      id="feedback-name"
                      value={feedbackName}
                      onChange={(event) => setFeedbackName(event.target.value)}
                      maxLength={120}
                      autoComplete="name"
                      className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="feedback-email"
                      className="mb-1.5 block text-xs text-muted-foreground"
                    >
                      Email <span className="opacity-60">(optional)</span>
                    </label>
                    <input
                      id="feedback-email"
                      type="email"
                      value={feedbackEmail}
                      onChange={(event) => setFeedbackEmail(event.target.value)}
                      maxLength={254}
                      autoComplete="email"
                      className="h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="feedback-message"
                    className="mb-1.5 block text-xs text-muted-foreground"
                  >
                    Message
                  </label>
                  <textarea
                    id="feedback-message"
                    value={feedbackMessage}
                    onChange={(event) => setFeedbackMessage(event.target.value)}
                    required
                    minLength={3}
                    maxLength={5000}
                    rows={5}
                    placeholder="Tell us what’s on your mind…"
                    className="w-full resize-y border border-border bg-background p-3 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/60 focus:border-primary"
                  />
                  <div className="mt-1 text-right text-[11px] text-muted-foreground">
                    {feedbackMessage.length}/5000
                  </div>
                </div>
                {feedbackError && (
                  <p role="alert" className="text-sm text-destructive">
                    {feedbackError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={feedbackStatus === "sending" || feedbackMessage.trim().length < 3}
                  className="btn-primary min-h-11 w-full justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {feedbackStatus === "sending" ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" /> Sending…
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" /> Send feedback
                    </>
                  )}
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-10 items-center justify-center gap-2 border border-border text-xs transition-colors hover:border-primary hover:text-primary"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp us instead
                </a>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </footer>
  );
}
