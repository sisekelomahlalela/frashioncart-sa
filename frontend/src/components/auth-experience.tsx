import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Chrome,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Store,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type InputHTMLAttributes } from "react";
import editorialImage from "@/assets/hero.jpg";
import { Wordmark } from "@/components/wordmark";
import { useAuth, type Role } from "@/lib/auth-store";
import { getAuthRememberMe } from "@/lib/supabase/client";
import { emailSchema, passwordSchema } from "@shared/validation";

type AuthMode = "login" | "signup" | "reset";

export function AuthExperience({ initialMode }: { initialMode: AuthMode }) {
  const { pathname } = useLocation();
  const mode: AuthMode =
    initialMode === "reset" ? "reset" : pathname === "/signup" ? "signup" : "login";
  const {
    user,
    ready,
    login,
    signup,
    loginWithGoogle,
    requestPasswordReset,
    updatePassword,
    recoveryPending,
  } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [recoveryLink, setRecoveryLink] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  useEffect(() => {
    setRememberMe(getAuthRememberMe());
  }, []);

  useEffect(() => {
    if (initialMode !== "reset") return;
    if (window.location.hash.includes("type=recovery")) setRecoveryLink(true);
  }, [initialMode]);

  useEffect(() => {
    if (!ready || !user || mode === "reset" || recoveryPending) return;
    const sellerIntent =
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
    if (applicationStatus === "approved" && user.role !== "brand") {
      void navigate({ to: "/seller/application" });
      return;
    }
    if (applicationStatus === "draft" || applicationStatus === "action_required" || sellerIntent) {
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
  }, [initialMode, mode, navigate, ready, recoveryPending, user]);

  const resetErrors = () => {
    setError("");
    setFieldErrors({});
  };

  const onLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || googlePending) return;
    resetErrors();
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      setFieldErrors({ email: "Enter a valid email address." });
      return;
    }
    if (!password) {
      setFieldErrors({ password: "Enter your password." });
      return;
    }
    setPending(true);
    const result = await login(parsedEmail.data, password, rememberMe);
    setPending(false);
    if (!result.ok) setError(result.error);
  };

  const onSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || googlePending) return;
    resetErrors();
    const errors: Record<string, string> = {};
    const cleanedName = fullName.trim().replace(/\s+/g, " ");
    const parsedEmail = emailSchema.safeParse(email);
    const parsedPassword = passwordSchema.safeParse(password);
    if (cleanedName.length < 2 || cleanedName.length > 120 || !cleanedName.includes(" ")) {
      errors.fullName = "Enter your first and last name.";
    }
    if (!parsedEmail.success) errors.email = "Enter a valid email address.";
    if (!parsedPassword.success)
      errors.password = parsedPassword.error.issues[0]?.message ?? "Choose a stronger password.";
    if (confirmPassword !== password) errors.confirmPassword = "Your passwords do not match.";
    if (!termsAccepted) errors.terms = "Please accept the Terms of Service and Privacy Policy.";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    if (!parsedEmail.success || !parsedPassword.success) return;

    const [firstName, ...surname] = cleanedName.split(" ");
    const lastName = surname.join(" ");
    if (firstName.length > 60 || lastName.length > 60) {
      setFieldErrors({ fullName: "Each name must be 60 characters or fewer." });
      return;
    }
    setPending(true);
    const result = await signup({
      firstName,
      lastName,
      email: parsedEmail.data,
      password: parsedPassword.data,
      role,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setConfirmationSent(true);
      return;
    }
    void navigate({ to: role === "seller" ? "/seller/onboarding" : "/account" });
  };

  const onGoogle = async () => {
    if (pending || googlePending) return;
    resetErrors();
    setGooglePending(true);
    const result = await loginWithGoogle({
      rememberMe: mode === "login" ? rememberMe : true,
      sellerIntent: mode === "signup" && role === "seller",
    });
    setGooglePending(false);
    if (!result.ok) setError(result.error);
  };

  const onRequestReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    resetErrors();
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      setFieldErrors({ email: "Enter a valid email address." });
      return;
    }
    setPending(true);
    const result = await requestPasswordReset(parsedEmail.data);
    setPending(false);
    if (result.ok) setResetSent(true);
    else setError(result.error);
  };

  const onUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    resetErrors();
    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) {
      setFieldErrors({
        password: parsedPassword.error.issues[0]?.message ?? "Choose a stronger password.",
      });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: "Your passwords do not match." });
      return;
    }
    setPending(true);
    const result = await updatePassword(parsedPassword.data);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPasswordUpdated(true);
    setTimeout(() => void navigate({ to: user?.role === "seller" ? "/seller" : "/account" }), 900);
  };

  const showRecoveryForm = recoveryPending || recoveryLink;
  const title = mode === "signup" ? "A better way to find your style." : "Welcome to FrashionCart.";
  const subtitle =
    mode === "signup" ? "Your style. Your marketplace." : "Your style. Your marketplace.";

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
        <div className="auth-panel-enter w-full max-w-[440px]" key={mode}>
          <div className="mb-8 md:mb-10">
            <p className="eyebrow mb-3 text-primary">
              {mode === "signup" ? "Join the FrashionCart community" : "FrashionCart account"}
            </p>
            <h2 className="font-display text-4xl leading-none sm:text-5xl">
              {mode === "reset"
                ? showRecoveryForm
                  ? "Choose a new password."
                  : "Reset your password."
                : title}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{subtitle}</p>
          </div>

          {mode !== "reset" && (
            <nav
              className="mb-8 grid grid-cols-2 border-b border-border"
              role="tablist"
              aria-label="Account access"
            >
              <Link
                to="/login"
                role="tab"
                aria-selected={mode === "login"}
                className={`relative py-3 text-center text-sm transition-colors ${mode === "login" ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                Log In
              </Link>
              <Link
                to="/signup"
                role="tab"
                aria-selected={mode === "signup"}
                className={`relative py-3 text-center text-sm transition-colors ${mode === "signup" ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                Create Account
              </Link>
            </nav>
          )}

          {confirmationSent ? (
            <div className="border-y border-border py-8" role="status" aria-live="polite">
              <Mail className="mb-4 h-5 w-5 text-primary" />
              <h3 className="font-display text-3xl">Check your inbox.</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                We sent a confirmation link to <strong className="text-foreground">{email}</strong>.
                Confirm your email to continue.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                Return to log in <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : mode === "login" ? (
            <form className="space-y-5" onSubmit={onLogin} noValidate>
              <AuthField
                label="Email address"
                icon={Mail}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fieldErrors.email}
              />
              <div>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <span className="eyebrow">Password</span>
                  <Link
                    to="/reset-password"
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <AuthField
                  label="Password"
                  icon={LockKeyhole}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  error={fieldErrors.password}
                  hideLabel
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="grid h-10 w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Remember me
              </label>
              {error && <ErrorMessage>{error}</ErrorMessage>}
              <PrimaryButton
                pending={pending}
                pendingLabel="Logging in..."
                disabled={googlePending}
                type="submit"
              >
                Log In
              </PrimaryButton>
              <OrDivider />
              <GoogleButton pending={googlePending} disabled={pending} onClick={onGoogle} />
              <p className="pt-2 text-center text-sm text-muted-foreground">
                New to FrashionCart?{" "}
                <Link
                  to="/signup"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </form>
          ) : mode === "signup" ? (
            <form className="space-y-5" onSubmit={onSignup} noValidate>
              <fieldset>
                <legend className="eyebrow mb-3">I am joining as a</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <RoleChoice
                    current={role}
                    value="customer"
                    title="Shop"
                    description="Discover products, save favorites and shop independent labels."
                    icon={UserRound}
                    onChange={setRole}
                  />
                  <RoleChoice
                    current={role}
                    value="seller"
                    title="Sell on FrashionCart"
                    description="Create your presence and sell on FrashionCart."
                    icon={Store}
                    onChange={setRole}
                  />
                </div>
              </fieldset>
              <AuthField
                label="Full name"
                icon={UserRound}
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                error={fieldErrors.fullName}
              />
              <AuthField
                label="Email address"
                icon={Mail}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fieldErrors.email}
              />
              <AuthField
                label="Password"
                icon={LockKeyhole}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={fieldErrors.password}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="grid h-10 w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
              <AuthField
                label="Confirm password"
                icon={LockKeyhole}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                error={fieldErrors.confirmPassword}
              />
              <p className="-mt-2 text-xs text-muted-foreground">
                Use at least 8 characters, with a letter and a number.
              </p>
              <div>
                <div className="flex min-h-11 items-start gap-3 text-xs leading-5 text-muted-foreground">
                  <input
                    id="terms-accept"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                    aria-describedby={fieldErrors.terms ? "terms-error" : undefined}
                  />
                  <p>
                    <label htmlFor="terms-accept" className="cursor-pointer">
                      I agree to the
                    </label>{" "}
                    <Link to="/terms" className="text-foreground underline underline-offset-4">
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" className="text-foreground underline underline-offset-4">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
                {fieldErrors.terms && (
                  <p id="terms-error" className="mt-1 text-xs text-destructive">
                    {fieldErrors.terms}
                  </p>
                )}
              </div>
              {error && <ErrorMessage>{error}</ErrorMessage>}
              <PrimaryButton
                pending={pending}
                pendingLabel="Creating your account..."
                disabled={googlePending}
                type="submit"
              >
                Create Account
              </PrimaryButton>
              <OrDivider />
              <GoogleButton pending={googlePending} disabled={pending} onClick={onGoogle} />
              <p className="pt-1 text-center text-xs text-muted-foreground">
                Seller details and storefront setup come after you create your account.
              </p>
            </form>
          ) : showRecoveryForm ? (
            <form className="space-y-5" onSubmit={onUpdatePassword} noValidate>
              {passwordUpdated ? (
                <p className="border-y border-primary/30 py-4 text-sm text-primary" role="status">
                  Your password has been updated. Taking you to your account...
                </p>
              ) : (
                <>
                  <AuthField
                    label="New password"
                    icon={LockKeyhole}
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    error={fieldErrors.password}
                    trailing={
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="grid h-10 w-10 place-items-center text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    }
                  />
                  <AuthField
                    label="Confirm new password"
                    icon={LockKeyhole}
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    error={fieldErrors.confirmPassword}
                  />
                  {error && <ErrorMessage>{error}</ErrorMessage>}
                  <PrimaryButton
                    pending={pending}
                    pendingLabel="Updating password..."
                    type="submit"
                  >
                    Save New Password
                  </PrimaryButton>
                </>
              )}
            </form>
          ) : (
            <form className="space-y-5" onSubmit={onRequestReset} noValidate>
              {resetSent ? (
                <p
                  className="border-y border-border py-5 text-sm leading-6 text-muted-foreground"
                  role="status"
                  aria-live="polite"
                >
                  If an account exists for <strong className="text-foreground">{email}</strong>, we
                  sent a secure password reset link.
                </p>
              ) : (
                <>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Enter the email address for your FrashionCart account and we’ll send a secure
                    reset link.
                  </p>
                  <AuthField
                    label="Email address"
                    icon={Mail}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    error={fieldErrors.email}
                  />
                  {error && <ErrorMessage>{error}</ErrorMessage>}
                  <PrimaryButton
                    pending={pending}
                    pendingLabel="Sending reset link..."
                    type="submit"
                  >
                    Send Reset Link
                  </PrimaryButton>
                </>
              )}
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Back to log in <ArrowRight className="h-4 w-4" />
              </Link>
            </form>
          )}
          <p className="mt-9 border-t border-border pt-5 text-center text-[10px] uppercase tracking-[.16em] text-muted-foreground">
            Independent fashion · South Africa
          </p>
        </div>
      </section>
    </main>
  );
}

function AuthField({
  label,
  icon: Icon,
  error,
  hideLabel = false,
  trailing,
  ...inputProps
}: {
  label: string;
  icon: typeof Mail;
  error?: string;
  hideLabel?: boolean;
  trailing?: React.ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = inputProps.id ?? `auth-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const errorId = `${id}-error`;
  return (
    <div className="block">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "eyebrow mb-1.5 block"}>
        {label}
      </label>
      <span
        className={`flex min-h-12 items-center border-b bg-transparent transition-colors focus-within:border-primary ${error ? "border-destructive" : "border-border"}`}
      >
        <Icon aria-hidden="true" className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          {...inputProps}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : inputProps["aria-describedby"]}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base outline-none placeholder:text-muted-foreground/70"
          placeholder={hideLabel ? "Enter your password" : undefined}
        />
        {trailing}
      </span>
      {error && (
        <span id={errorId} className="mt-1.5 block text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}

function RoleChoice({
  current,
  value,
  title,
  description,
  icon: Icon,
  onChange,
}: {
  current: Role;
  value: Role;
  title: string;
  description: string;
  icon: typeof UserRound;
  onChange: (role: Role) => void;
}) {
  const selected = current === value;
  return (
    <label
      className={`relative flex min-h-[98px] cursor-pointer gap-3 border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${selected ? "border-primary bg-primary/5" : "border-border hover:border-foreground/40"}`}
    >
      <input
        type="radio"
        name="account-role"
        value={value}
        checked={selected}
        onChange={() => onChange(value)}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      />
      <span
        className={`pointer-events-none grid h-8 w-8 shrink-0 place-items-center border ${selected ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="pointer-events-none min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-1 block text-xs leading-4 text-muted-foreground">{description}</span>
      </span>
      <span
        className={`pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full ${selected ? "bg-primary" : "bg-transparent"}`}
        aria-hidden="true"
      />
    </label>
  );
}

function PrimaryButton({
  pending,
  pendingLabel,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pending: boolean; pendingLabel: string }) {
  return (
    <button
      {...props}
      disabled={pending || props.disabled}
      className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {pending ? pendingLabel : children}
      {!pending && (
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-1"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

function GoogleButton({
  pending,
  disabled,
  onClick,
}: {
  pending: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending || disabled}
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-sm border border-border bg-transparent px-5 text-sm font-medium transition-all hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? (
        <LoaderCircle className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      )}
      {pending ? "Connecting..." : "Continue with Google"}
    </button>
  );
}

function OrDivider() {
  return (
    <div
      className="flex items-center gap-4 py-1 text-[10px] uppercase tracking-[.2em] text-muted-foreground"
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-border" /> OR <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </p>
  );
}
