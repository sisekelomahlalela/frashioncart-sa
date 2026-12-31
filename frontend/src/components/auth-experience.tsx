import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, Store, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import editorialImage from "@/assets/hero.jpg";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";

type AuthMode = "login" | "signup";

export function AuthExperience({ initialMode }: { initialMode: AuthMode }) {
  const isSignup = initialMode === "signup";
  const { user, ready, login, register, loginWithGoogle, requestPasswordReset } = useAuth();
  const navigate = useNavigate();
  const [sellerIntent, setSellerIntent] = useState(false);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [error, setError] = useState("");
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [recoveryPending, setRecoveryPending] = useState(false);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [brandName, setBrandName] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("intent") === "seller") {
      setSellerIntent(true);
    }
    const oauthError = params.get("error_description") || params.get("error");
    if (oauthError) {
      setError(oauthError);
    }
  }, []);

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
    if (user.role === "admin" || user.role === "super_admin") {
      void navigate({ to: "/admin" });
      return;
    }
    void navigate({ to: user.role === "seller" ? "/seller" : "/account" });
  }, [navigate, ready, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setError("");

    if (isSignup) {
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter.");
        return;
      }
      setPending(true);
      const res = await register({
        email,
        password,
        firstName,
        lastName,
        phone,
        isSeller: sellerIntent,
        brandName: sellerIntent ? brandName : undefined,
      });
      setPending(false);
      if (!res.ok) {
        setError(res.error);
      }
    } else {
      setPending(true);
      const res = await login(email, password);
      setPending(false);
      if (!res.ok) {
        setError(res.error);
      }
    }
  };

  const handleGoogleAuth = async (asSeller: boolean) => {
    if (pending || googlePending) return;
    setError("");
    setGooglePending(true);
    const res = await loginWithGoogle({
      sellerIntent: asSeller,
      brandName: asSeller ? brandName : undefined,
    });
    if (!res.ok) {
      setGooglePending(false);
      setError(res.error);
    }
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
          <Link to="/" aria-label="FrashionCart home" className="w-fit">
            <Wordmark size="md" surface="dark" />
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
          <div className="mb-6 md:mb-8">
            <p className="eyebrow mb-2 text-primary">
              {isSignup
                ? "Join the FrashionCart community"
                : sellerIntent
                  ? "Designer & seller access"
                  : "FrashionCart account"}
            </p>
            <h2 className="font-display text-3xl leading-tight sm:text-4xl">
              {isSignup
                ? "A better way to find your style."
                : sellerIntent
                  ? "Sign in to your storefront."
                  : "Welcome back to FrashionCart."}
            </h2>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {isSignup
                ? "Create a customer profile or apply to sell on the marketplace."
                : "Sign in with Google or your email and password to access your account or seller dashboard."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 border-l-2 border-destructive bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive leading-relaxed"
            >
              {error}
            </div>
          )}

          {/* Google OAuth Sign In (Shoppers & Sellers) */}
          <div className="mb-5 space-y-2.5">
            {!isSignup && (
              <fieldset className="mb-3">
                <legend className="eyebrow mb-2 text-[10px]">Continue as</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={!sellerIntent}
                    onClick={() => setSellerIntent(false)}
                    className={`flex items-center justify-center gap-2 border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      !sellerIntent
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border text-muted-foreground hover:border-foreground/40"
                    }`}
                  >
                    <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Shopper
                  </button>
                  <button
                    type="button"
                    aria-pressed={sellerIntent}
                    onClick={() => setSellerIntent(true)}
                    className={`flex items-center justify-center gap-2 border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      sellerIntent
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border text-muted-foreground hover:border-foreground/40"
                    }`}
                  >
                    <Store className="h-3.5 w-3.5" aria-hidden="true" />
                    Seller / Brand
                  </button>
                </div>
              </fieldset>
            )}

            <button
              type="button"
              disabled={pending || googlePending}
              onClick={() => void handleGoogleAuth(sellerIntent)}
              className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-sm border border-border bg-card px-4 text-xs font-medium text-foreground shadow-xs transition hover:border-foreground/50 hover:bg-secondary/50 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {googlePending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleLogoIcon />
              )}
              {googlePending
                ? "Connecting to Google…"
                : sellerIntent
                  ? "Continue with Google as Seller"
                  : "Continue with Google"}
            </button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-widest">
                <span className="bg-background px-2.5 text-muted-foreground">Or with email</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignup && (
              <fieldset className="mb-4">
                <legend className="eyebrow mb-2 text-xs">I am here to</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <AccountTypeChoice
                    selected={!sellerIntent}
                    title="Shop"
                    description="Discover & buy South African fashion."
                    icon={UserRound}
                    onClick={() => setSellerIntent(false)}
                  />
                  <AccountTypeChoice
                    selected={sellerIntent}
                    title="Sell"
                    description="Open a designer brand storefront."
                    icon={Store}
                    onClick={() => setSellerIntent(true)}
                  />
                </div>
              </fieldset>
            )}

            {isSignup && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="field-input py-2 text-xs w-full"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="field-input py-2 text-xs w-full"
                  />
                </div>
              </div>
            )}

            {isSignup && sellerIntent && (
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                  Brand / Studio Name
                </label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Studio Mzansi"
                  className="field-input py-2 text-xs w-full"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.co.za"
                className="field-input py-2 text-xs w-full"
              />
            </div>

            {isSignup && (
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+27 82 000 0000"
                  className="field-input py-2 text-xs w-full"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Password
                </label>
                <div className="flex items-center gap-3">
                  {!isSignup && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryOpen((v) => !v);
                        setRecoveryEmail(email);
                        setRecoveryNotice("");
                      }}
                      className="text-[10px] text-primary hover:underline transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                minLength={8}
                className="field-input py-2 text-xs w-full"
              />
            </div>

            {isSignup && (
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  minLength={8}
                  className="field-input py-2 text-xs w-full"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-foreground px-5 text-xs font-semibold uppercase tracking-widest text-background shadow-sm transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {pending ? (
                <LoaderCircle className="h-4 w-4 animate-spin text-background" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
              {pending
                ? isSignup
                  ? "Creating Account…"
                  : "Authenticating…"
                : isSignup
                  ? sellerIntent
                    ? "Register & Start Seller Onboarding"
                    : "Create Account"
                  : "Sign In"}
            </button>
          </form>

          {/* Quick links & toggle between Login and Signup */}
          <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            {isSignup ? (
              <p>
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Sign in here
                </Link>
              </p>
            ) : (
              <div className="space-y-2">
                <p>
                  Don't have an account yet?{" "}
                  <Link
                    to="/signup"
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Create an account
                  </Link>
                </p>
                <p className="text-[11px]">
                  Designer or Brand?{" "}
                  <Link
                    to="/signup"
                    search={{ intent: "seller" }}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Apply to open a storefront
                  </Link>
                </p>
              </div>
            )}
          </div>

          {!isSignup && recoveryOpen && (
            <div className="mt-5 rounded border border-border bg-card p-4 space-y-3 text-xs">
              <div className="font-medium text-foreground">Reset your password</div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Enter your registered email address and we will send password recovery instructions.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="name@example.co.za"
                  className="field-input py-2 text-xs flex-1"
                />
                <button
                  type="button"
                  disabled={recoveryPending}
                  onClick={async () => {
                    setRecoveryPending(true);
                    const res = await requestPasswordReset(recoveryEmail);
                    setRecoveryPending(false);
                    setRecoveryNotice(res.message || res.error || "Check your email.");
                  }}
                  className="bg-foreground text-background px-4 py-2 text-[10px] uppercase tracking-widest font-medium hover:opacity-90"
                >
                  {recoveryPending ? "Sending…" : "Send link"}
                </button>
              </div>
              {recoveryNotice && (
                <p className="text-[11px] text-primary leading-relaxed">{recoveryNotice}</p>
              )}
            </div>
          )}

          {/* Administrative portal link (no hardcoded credentials exposed) */}
          {!isSignup && (
            <div className="mt-6 rounded border border-border/60 bg-muted/30 p-3 text-xs">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                <span>Administrator Access</span>
                <Link to="/admin/login" className="text-primary hover:underline text-[10px] font-medium">
                  Control Center Portal →
                </Link>
              </div>
              <p className="text-[10px] text-muted-foreground leading-normal">
                Authorized marketplace administrators sign in with their @frashioncart.co.za governance credentials.
              </p>
            </div>
          )}

          <p className="mt-8 text-center text-[10px] uppercase tracking-[.16em] text-muted-foreground">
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

function GoogleLogoIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}
