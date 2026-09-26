import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-store";
import { loginSchema, toFieldErrors, type FieldErrors } from "@shared/validation";
import { Wordmark } from "@/components/wordmark";
import { Chrome, Eye, EyeOff } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — FrashionCart S.A" }] }),
  component: LoginPage,
});

function LoginPage() {
  const { login, loginWithGoogle, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);

  useEffect(() => {
    if (ready && user) void navigate({ to: user.role === "brand" ? "/seller" : "/account" });
  }, [navigate, ready, user]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) return setErrors(toFieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    void (async () => {
      const res = await login(parsed.data.email, parsed.data.password);
      setPending(false);
      if (!res.ok) return setErrors({ _form: res.error });
      // Navigation is handled by the useEffect watching the `user` state
    })();
  };

  const onGoogle = async () => {
    if (googlePending) return;
    setGooglePending(true);
    const result = await loginWithGoogle();
    setGooglePending(false);
    if (!result.ok) setErrors({ _form: result.error });
  };

  return (
    <div className="min-h-screen bg-background grid md:grid-cols-2">
      {/* Left panel — decorative */}
      <div className="hidden md:flex flex-col justify-between bg-foreground text-background p-12 lg:p-16">
        <Link to="/" aria-label="FrashionCart home">
          <Wordmark className="text-background [&_[style]]:opacity-80" />
        </Link>
        <div>
          <p className="font-display text-5xl lg:text-6xl leading-[.92] tracking-[-0.03em]">
            Fashion that tells a story.
          </p>
          <p className="mt-6 text-sm text-background/60 leading-relaxed max-w-xs">
            South Africa's most considered marketplace for independent fashion brands.
          </p>
        </div>
        <p className="text-xs text-background/40 uppercase tracking-widest">FrashionCart S.A</p>
      </div>

      {/* Right panel — form */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        {/* Mobile logo */}
        <Link to="/" aria-label="FrashionCart home" className="mb-12 md:hidden">
          <Wordmark size="lg" />
        </Link>

        <div className="max-w-sm w-full mx-auto">
          <div className="eyebrow mb-2 text-primary">Welcome back</div>
          <h1 className="font-display text-4xl mb-2">Sign in.</h1>
          <p className="mb-8 text-sm text-muted-foreground">
            Continue to your FrashionCart account.
          </p>

          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <Field
              label="Email address"
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
            <div className="relative">
              <Field
                label="Password"
                type={showPwd ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-0 top-6 p-1 text-muted-foreground hover:text-foreground transition-colors"
                aria-label={showPwd ? "Hide password" : "Show password"}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="text-right">
              <span className="text-xs text-muted-foreground">
                Password reset available via Supabase Auth.
              </span>
            </div>

            {errors._form && (
              <div
                role="alert"
                className="text-xs text-destructive bg-destructive/8 border border-destructive/20 px-3 py-2"
              >
                {errors._form}
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="btn-primary w-full justify-center py-4"
            >
              {pending ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="my-7 flex items-center gap-4 text-[10px] uppercase tracking-widest text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or continue with
            <span className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            onClick={onGoogle}
            disabled={googlePending}
            className="btn-outline w-full justify-center py-3.5"
          >
            <Chrome className="h-4 w-4" />
            {googlePending ? "Connecting…" : "Google"}
          </button>

          <p className="mt-8 text-sm text-muted-foreground">
            New to FrashionCart?{" "}
            <Link
              to="/signup"
              className="text-primary hover:text-primary/70 transition-colors font-medium"
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Field({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <div className="eyebrow mb-2">{label}</div>
      <input
        {...props}
        aria-invalid={!!error}
        className={`field-input ${error ? "[border-bottom-color:var(--color-destructive)]" : ""}`}
      />
      {error && <div className="mt-1 text-xs text-destructive">{error}</div>}
    </label>
  );
}
