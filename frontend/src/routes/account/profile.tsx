import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import { useState, useEffect } from "react";
import { nameField, type FieldErrors } from "@shared/validation";
import { UserCheck, ShieldCheck, Mail, Phone, Calendar, Sparkles, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/account/profile")({
  head: () => ({ meta: [{ title: "Personal details — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <ProfilePage />
    </RequireRole>
  ),
});

function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [genderPreference, setGenderPreference] = useState("all");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setPhone(user.phone || "");
    }
  }, [user]);

  if (!user) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setErrors({});

    const fnTrimmed = firstName.trim();
    const lnTrimmed = lastName.trim();

    if (!fnTrimmed) {
      setErrors((prev) => ({ ...prev, firstName: "First name is required." }));
      return;
    }
    if (!lnTrimmed) {
      setErrors((prev) => ({ ...prev, lastName: "Last name is required." }));
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        firstName: fnTrimmed,
        lastName: lnTrimmed,
        phone: phone.trim() || null,
      });
      setMessage({ type: "success", text: "Your personal details have been successfully updated." });
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.message || "We couldn't save your details. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFirstName(user.firstName || "");
    setLastName(user.lastName || "");
    setPhone(user.phone || "");
    setMessage(null);
    setErrors({});
  };

  return (
    <AccountLayout title="Personal details">
      <div className="max-w-2xl space-y-10">
        {/* Profile Card Header */}
        <div className="flex items-center gap-5 border border-border p-6 bg-card">
          <div className="grid h-16 w-16 place-items-center bg-foreground text-background font-display text-2xl font-medium rounded-sm">
            {user.firstName ? user.firstName[0].toUpperCase() : "F"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl">{user.fullName || `${user.firstName} ${user.lastName}`}</h2>
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 uppercase tracking-widest">
                <UserCheck className="h-3 w-3" /> Verified Member
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-3">
              <span>Member since {new Date(user.createdAt || Date.now()).toLocaleDateString("en-ZA", { month: "short", year: "numeric" })}</span>
              <span>·</span>
              <span className="capitalize">{user.role} Account</span>
            </p>
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="eyebrow border-b border-border pb-2">Account Identification</div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="First name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              error={errors.firstName}
              required
              placeholder="e.g. Sisekelo"
            />
            <Field
              label="Last name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              error={errors.lastName}
              required
              placeholder="e.g. Dlamini"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Email address"
              value={user.email}
              readOnly
              icon={<Mail className="h-4 w-4 text-muted-foreground" />}
              helper="Email is managed via your secure login credential."
            />
            <Field
              label="Mobile phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              placeholder="+27 82 123 4567"
              icon={<Phone className="h-4 w-4 text-muted-foreground" />}
              helper="Used for courier delivery updates via SMS/WhatsApp."
            />
          </div>

          <div className="pt-4">
            <div className="eyebrow border-b border-border pb-2 mb-4">Shopping Preferences</div>
            <div className="space-y-2">
              <span className="text-xs text-muted-foreground block">Curated Feed Preference</span>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "all", label: "All Collections" },
                  { id: "women", label: "Womenswear" },
                  { id: "men", label: "Menswear" },
                ].map((pref) => (
                  <button
                    type="button"
                    key={pref.id}
                    onClick={() => setGenderPreference(pref.id)}
                    className={`border p-3 text-xs uppercase tracking-widest text-center transition-colors ${
                      genderPreference === pref.id
                        ? "border-foreground bg-secondary font-medium"
                        : "border-border hover:border-muted-foreground"
                    }`}
                  >
                    {pref.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {message && (
            <div
              role={message.type === "error" ? "alert" : "status"}
              className={`p-4 text-xs flex items-center gap-2 border ${
                message.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  : "border-destructive/30 bg-destructive/5 text-destructive"
              }`}
            >
              {message.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-4 border-t border-border">
            <button
              type="submit"
              disabled={saving}
              className="bg-foreground px-8 py-3.5 text-xs uppercase tracking-widest text-background transition-opacity hover:opacity-90 disabled:opacity-50 font-medium"
            >
              {saving ? "Saving Changes…" : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="border border-border px-6 py-3.5 text-xs uppercase tracking-widest hover:bg-secondary transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>

        {/* POPIA & Privacy Notice */}
        <div className="border border-border p-5 bg-muted/20 text-xs space-y-2.5">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> POPIA & PRIVACY
          </div>
          <p className="text-muted-foreground leading-relaxed">
            FrashionCart S.A. respects your privacy and handles your personal information in accordance with applicable South African data protection law, including POPIA.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            We do not sell your personal information. To operate our marketplace, we may share relevant information with trusted service providers, such as payment processors, delivery partners, and technology providers, where necessary for the services they perform.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            We limit information sharing to what is reasonably necessary for the relevant purpose and apply appropriate safeguards to protect personal information. Your information may also be disclosed where required or permitted by applicable law.
          </p>
          <p className="text-muted-foreground leading-relaxed pt-1">
            For details about the information we collect, how we use and share it, how long we retain it, and how you can exercise your privacy rights, please read our{" "}
            <Link
              to="/privacy"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </AccountLayout>
  );
}

function Field({
  label,
  error,
  helper,
  icon,
  ...props
}: {
  label: string;
  error?: string;
  helper?: string;
  icon?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1.5">
      <span className="eyebrow block text-muted-foreground">{label}</span>
      <div className="relative">
        <input
          {...props}
          className={`w-full border-b bg-transparent py-2.5 text-sm outline-none transition-colors ${
            error
              ? "border-destructive focus:border-destructive"
              : props.readOnly
                ? "border-border/60 text-muted-foreground cursor-not-allowed bg-muted/10"
                : "border-border focus:border-foreground"
          } ${icon ? "pr-8" : ""}`}
        />
        {icon && <div className="absolute right-1 top-2.5 pointer-events-none">{icon}</div>}
      </div>
      {error && <p className="text-[11px] text-destructive">{error}</p>}
      {helper && !error && <p className="text-[11px] text-muted-foreground">{helper}</p>}
    </label>
  );
}
