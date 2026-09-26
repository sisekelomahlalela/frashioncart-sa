import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useAuth, type Role } from "@/lib/auth-store";
import { signupSchema, toFieldErrors, type FieldErrors } from "@shared/validation";
import { Chrome, Eye, EyeOff, Check, ShoppingBag, Store } from "lucide-react";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Create account — FrashionCart S.A" }] }),
  component: SignupPage,
});

function SignupPage() {
  const { signup, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("customer");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    brandName: "",
    brandTagline: "",
    brandLocation: "",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [googlePending, setGooglePending] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const parsed = signupSchema.safeParse({ ...form, role });
    if (!parsed.success) return setErrors(toFieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    void (async () => {
      const res = await signup({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        password: parsed.data.password,
        role,
        brandName: role === "brand" ? parsed.data.brandName : undefined,
        brandTagline: role === "brand" ? parsed.data.brandTagline : undefined,
        brandLocation: role === "brand" ? parsed.data.brandLocation : undefined,
      });
      setPending(false);
      if (!res.ok) return setErrors({ _form: res.error });
      if (res.needsEmailConfirmation) {
        setConfirmationRequired(true);
      } else {
        navigate({ to: role === "brand" ? "/seller" : "/account" });
      }
    })();
  };

  const onGoogle = async () => {
    if (googlePending) return;
    setErrors({});
    setGooglePending(true);
    const result = await loginWithGoogle();
    setGooglePending(false);
    if (!result.ok) setErrors({ _form: result.error });
  };

  if (confirmationRequired) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="mx-auto mb-6 h-14 w-14 rounded-full bg-primary/10 grid place-items-center">
            <Check className="h-6 w-6 text-primary" />
          </div>
          <div className="eyebrow mb-3 text-primary">Account created</div>
          <h2 className="font-display text-4xl mb-4">Check your inbox.</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mb-8">
            We created your account and sent a confirmation link to{" "}
            <strong className="text-foreground">{form.email}</strong>. Once confirmed, sign in to
            continue.
          </p>
          <Link to="/login" className="btn-primary inline-flex justify-center">
            Go to sign in
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-6 py-16">
        <div className="eyebrow mb-2 text-primary">Join FrashionCart S.A</div>
        <h1 className="font-display text-4xl md:text-5xl mb-8">Create account.</h1>

        {/* Role toggle */}
        <div className="mb-8 grid grid-cols-2 gap-3">
          {(
            [
              { value: "customer", label: "I'm a shopper", icon: ShoppingBag },
              { value: "brand", label: "I'm a brand", icon: Store },
            ] as { value: Role; label: string; icon: React.ElementType }[]
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setRole(value)}
              className={`flex items-center justify-center gap-2.5 border py-4 text-sm transition-all ${
                role === value
                  ? "border-primary bg-primary/5 text-primary font-medium"
                  : "border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First name"
              value={form.firstName}
              onChange={set("firstName")}
              autoComplete="given-name"
              required
              error={errors.firstName}
            />
            <Input
              label="Last name"
              value={form.lastName}
              onChange={set("lastName")}
              autoComplete="family-name"
              required
              error={errors.lastName}
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={set("email")}
            autoComplete="email"
            required
            error={errors.email}
          />
          <div className="relative">
            <Input
              label="Password"
              type={showPwd ? "text" : "password"}
              value={form.password}
              onChange={set("password")}
              autoComplete="new-password"
              required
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
          <p className="text-[11px] text-muted-foreground">
            Minimum 8 characters with at least one letter and one number.
          </p>

          {/* Brand fields */}
          {role === "brand" && (
            <div className="mt-8 space-y-5 border border-primary/20 bg-primary/3 p-5">
              <div className="eyebrow text-primary">Your label</div>
              <Input
                label="Brand name"
                value={form.brandName}
                onChange={set("brandName")}
                required
                error={errors.brandName}
              />
              <Input
                label="Tagline"
                value={form.brandTagline}
                onChange={set("brandTagline")}
                placeholder="Tailored essentials, made in Cape Town."
                error={errors.brandTagline}
              />
              <Input
                label="Location"
                value={form.brandLocation}
                onChange={set("brandLocation")}
                placeholder="Cape Town, ZA"
                error={errors.brandLocation}
              />
            </div>
          )}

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
            {pending ? "Creating…" : `Create ${role === "brand" ? "brand account" : "account"}`}
          </button>

          <div className="flex items-center gap-4 py-1 text-[10px] uppercase tracking-widest text-muted-foreground">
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
        </form>

        <p className="mt-8 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-primary hover:text-primary/70 transition-colors font-medium"
          >
            Sign in
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}

function Input({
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
