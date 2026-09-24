import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { useAuth } from "@/lib/auth-store";
import { loginSchema, toFieldErrors, type FieldErrors } from "@shared/validation";
import { Wordmark } from "@/components/wordmark";
import { Chrome } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — FrashionCart S.A" }] }),
  component: LoginPage,
});

function LoginPage() {
  const { login, loginWithGoogle, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    // Simulate async
    void (async () => {
      const res = await login(parsed.data.email, parsed.data.password);
      setPending(false);
      if (!res.ok) return setErrors({ _form: res.error });
      navigate({ to: "/account" });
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
    <div className="min-h-screen bg-background">
      <main className="mx-auto grid min-h-screen max-w-md content-center px-6 py-12">
        <Link to="/" aria-label="FrashionCart home" className="mb-14 justify-self-center">
          <Wordmark size="lg" />
        </Link>
        <div className="eyebrow mb-3">Welcome back</div>
        <h1 className="font-display text-5xl mb-2">Sign in.</h1>
        <p className="mb-10 text-sm text-muted-foreground">
          Continue to your FrashionCart account.
        </p>
        <form onSubmit={onSubmit} className="space-y-6" noValidate>
          <Field
            label="Email address"
            type="text"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <div className="text-right">
            <span className="text-xs text-muted-foreground">
              Password reset is available from Supabase Auth.
            </span>
          </div>
          {errors._form && (
            <div role="alert" className="text-xs text-destructive">
              {errors._form}
            </div>
          )}
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-foreground py-4 text-[11px] tracking-[0.2em] uppercase text-background disabled:opacity-50"
          >
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="my-7 flex items-center gap-4 text-[10px] uppercase tracking-widest text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <button
          type="button"
          onClick={onGoogle}
          disabled={googlePending}
          className="flex w-full items-center justify-center gap-3 border border-border py-4 text-[11px] uppercase tracking-[0.2em] disabled:opacity-50"
        >
          <Chrome className="h-4 w-4" /> {googlePending ? "Connecting…" : "Continue with Google"}
        </button>
        <p className="mt-8 text-sm text-muted-foreground">
          New to FrashionCart?{" "}
          <Link to="/signup" className="border-b border-foreground pb-0.5 text-foreground">
            Create an account
          </Link>
        </p>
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
        className={`w-full border-b bg-transparent py-2 text-sm outline-none focus:border-foreground ${error ? "border-destructive" : "border-border"}`}
      />
      {error && <div className="mt-1 text-xs text-destructive">{error}</div>}
    </label>
  );
}
