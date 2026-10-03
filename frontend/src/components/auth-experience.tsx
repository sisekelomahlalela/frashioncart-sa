import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, Store, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import editorialImage from "@/assets/hero.jpg";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";

type AuthMode = "login" | "signup";

export function AuthExperience({ initialMode }: { initialMode: AuthMode }) {
  const isSignup = initialMode === "signup";
  const { user, ready, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [sellerIntent, setSellerIntent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !user) return;
    const wantsSellerOnboarding =
      user.pendingSellerOnboarding ||
      sessionStorage.getItem("frashioncart.auth.seller-intent") === "true";
    const applicationStatus = user.sellerApplicationStatus;
    if (
      applicationStatus &&
      applicationStatus !== "draft" &&
      applicationStatus !== "action_required" &&
      applicationStatus !== "approved"
    ) {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      void navigate({ to: "/seller/application" });
      return;
    }
    if (applicationStatus === "approved" && user.role !== "seller") {
      void navigate({ to: "/seller/application" });
      return;
    }
    if (
      applicationStatus === "draft" ||
      applicationStatus === "action_required" ||
      wantsSellerOnboarding
    ) {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      void navigate({ to: "/seller/onboarding" });
      return;
    }
    if (user.role === "seller" && user.sellerStatus === "suspended") {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      void navigate({ to: "/seller/application" });
      return;
    }
    void navigate({ to: user.role === "seller" ? "/seller" : "/account" });
  }, [navigate, ready, user]);

  const handleGoogle = async () => {
    if (pending) return;
    setError("");
    setPending(true);
    const result = await loginWithGoogle({ sellerIntent: isSignup && sellerIntent });
    setPending(false);
    if (!result.ok) setError(result.error);
  };

  return (
    <main className="auth-experience min-h-screen bg-background text-foreground md:grid md:min-h-svh md:grid-cols-[.84fr_1.16fr]">
      <aside className="auth-editorial relative isolate h-[210px] overflow-hidden bg-foreground text-background sm:h-[260px] md:sticky md:top-0 md:h-svh">
        <img
          src={editorialImage}
          alt="Fashion campaign from the FrashionCart collection"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/20 md:bg-gradient-to-b md:from-black/35 md:via-black/15 md:to-black/65" />
        <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-8 md:p-10 lg:p-14">
          <Link to="/" aria-label="FrashionCart home" className="w-fit text-background">
            <Wordmark size="md" className="text-background" />
          </Link>
          <div className="max-w-md">
            <p className="eyebrow mb-2 text-white/70">Independent fashion, considered</p>
            <h1 className="font-display text-3xl leading-[.98] text-white sm:text-4xl md:text-5xl lg:text-6xl">
              Independent.
              <br />
              Authentic. You.
            </h1>
            <p className="mt-4 hidden max-w-sm text-sm leading-6 text-white/75 md:block">
              Discover distinctive South African labels and the people behind them.
            </p>
          </div>
          <p className="hidden text-[10px] uppercase tracking-[.18em] text-white/60 md:block">
            South Africa · Open to the world
          </p>
        </div>
      </aside>

      <section className="auth-form-surface flex min-h-[calc(100svh-210px)] items-center justify-center px-5 py-9 sm:min-h-[calc(100svh-260px)] sm:px-9 sm:py-12 md:min-h-svh md:px-10 lg:px-14 xl:px-20">
        <div className="auth-panel-enter w-full max-w-[440px]">
          <div className="mb-8 md:mb-10">
            <p className="eyebrow mb-3 text-primary">
              {isSignup ? "Join the FrashionCart community" : "FrashionCart account"}
            </p>
            <h2 className="font-display text-4xl leading-none sm:text-5xl">
              {isSignup ? "A better way to find your style." : "Welcome to FrashionCart."}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Your style. Your marketplace. Sign in securely with your Google account.
            </p>
          </div>

          {isSignup && (
            <fieldset className="mb-6">
              <legend className="eyebrow mb-3">I am here to</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <AccountTypeChoice
                  selected={!sellerIntent}
                  title="Shop"
                  description="Discover and shop independent labels."
                  icon={UserRound}
                  onClick={() => setSellerIntent(false)}
                />
                <AccountTypeChoice
                  selected={sellerIntent}
                  title="Sell"
                  description="Apply to open a FrashionCart storefront."
                  icon={Store}
                  onClick={() => setSellerIntent(true)}
                />
              </div>
            </fieldset>
          )}

          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={pending}
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-sm border border-border bg-white px-5 text-sm font-semibold text-[#1f1f1f] shadow-sm transition hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? (
              <LoaderCircle
                className="h-5 w-5 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <GoogleIcon />
            )}
            {pending ? "Connecting to Google…" : "Continue with Google"}
          </button>

          {error && (
            <p
              role="alert"
              className="mt-5 border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">
            {isSignup
              ? "Your FrashionCart profile is created automatically after Google sign-in."
              : "New to FrashionCart? Continue with Google and your account will be created automatically."}
          </p>

          {!isSignup && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Selling on FrashionCart?{" "}
              <Link
                to="/signup"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Start seller onboarding
              </Link>
            </p>
          )}

          <p className="mt-9 border-t border-border pt-5 text-center text-[10px] uppercase tracking-[.16em] text-muted-foreground">
            Independent fashion · South Africa
          </p>
        </div>
      </section>
    </main>
  );
}

function AccountTypeChoice({
  selected,
  title,
  description,
  icon: Icon,
  onClick,
}: {
  selected: boolean;
  title: string;
  description: string;
  icon: typeof UserRound;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-[88px] items-start gap-3 border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary bg-primary/5" : "border-border hover:border-foreground/40"}`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center border ${selected ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-1 block text-xs leading-4 text-muted-foreground">{description}</span>
      </span>
      {selected && (
        <ArrowRight className="ml-auto mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      )}
    </button>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.1c-1.8 1.2-4.1 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.2A20 20 0 0 0 24 44Z"
      />
      <path fill="#FBBC05" d="M12.8 27.8a12 12 0 0 1 0-7.6V15H5.9a20 20 0 0 0 0 17.9l6.9-5.1Z" />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.5 19.5 0 0 0 24 4 20 20 0 0 0 5.9 15l6.9 5.2C14.4 15.5 18.8 12 24 12Z"
      />
    </svg>
  );
}
