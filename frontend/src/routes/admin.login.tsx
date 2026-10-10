import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { ShieldCheck, Lock, Mail, Eye, EyeOff, AlertTriangle, ArrowRight, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Administrator Portal — FrashionCart S.A." }] }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { user, ready, loginAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user && (user.role === "admin" || user.role === "super_admin")) {
      void navigate({ to: "/admin" });
    }
  }, [navigate, ready, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Please enter your administrator email address.");
      return;
    }

    if (!password) {
      setError("Please enter your administrator password.");
      return;
    }

    setLoading(true);
    try {
      const result = await loginAdmin(email, password);
      if (result.ok) {
        void navigate({ to: "/admin" });
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError("An unexpected authentication error occurred. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0d0d0d] px-4 py-12 text-foreground selection:bg-amber-500/30 selection:text-amber-200">
      <div className="w-full max-w-md">
        {/* Header Branding */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block transition-opacity hover:opacity-90">
            <Wordmark size="md" />
          </Link>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[11px] font-medium tracking-widest uppercase text-amber-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Operations & Governance Portal
          </div>
        </div>

        {/* Login Card */}
        <div className="rounded-xl border border-white/10 bg-[#141414] p-8 shadow-2xl backdrop-blur-xl">
          <div className="mb-6 border-b border-white/5 pb-5">
            <h1 className="font-display text-2xl tracking-tight text-white sm:text-3xl">
              Administrator Sign In
            </h1>
            <p className="mt-1.5 text-xs text-white/50 leading-relaxed">
              Authorized personnel only. Access is monitored and audited in compliance with the Cybercrimes Act & POPIA.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-950/40 p-3.5 text-xs text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              <div className="flex-1 leading-relaxed">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium tracking-wider uppercase text-white/70 mb-1.5">
                Official Admin Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="support@frashioncart.co.za"
                  autoComplete="username"
                  required
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-10 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-amber-500/60 focus:bg-white/10"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-medium tracking-wider uppercase text-white/70">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-10 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-amber-500/60 focus:bg-white/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/80 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-3 text-xs font-semibold uppercase tracking-widest text-black transition-all hover:bg-amber-400 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none shadow-lg shadow-amber-500/10 cursor-pointer"
            >
              {loading ? (
                <span>Authenticating…</span>
              ) : (
                <>
                  <span>Access Control Center</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Authorized Accounts Selector */}
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-center justify-between text-[11px] text-white/50 mb-3">
              <span className="uppercase tracking-wider">Configured Administrative Roles</span>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("support@frashioncart.co.za");
                  setPassword("FrashionCart@2026");
                }}
                className="w-full flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] p-2.5 text-left text-xs transition hover:border-amber-500/40 hover:bg-white/[0.06] cursor-pointer"
              >
                <div>
                  <div className="font-medium text-white/90">Chief Operations Executive</div>
                  <div className="text-[11px] text-white/40">support@frashioncart.co.za</div>
                </div>
                <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400 uppercase tracking-wider">
                  Super Admin
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEmail("finance@frashioncart.co.za");
                  setPassword("Finance@2026");
                }}
                className="w-full flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] p-2.5 text-left text-xs transition hover:border-amber-500/40 hover:bg-white/[0.06] cursor-pointer"
              >
                <div>
                  <div className="font-medium text-white/90">Marketplace Settlement Officer</div>
                  <div className="text-[11px] text-white/40">finance@frashioncart.co.za</div>
                </div>
                <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 uppercase tracking-wider">
                  Finance
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Security Disclaimers */}
        <div className="mt-8 text-center text-xs text-white/40 space-y-2">
          <p className="flex items-center justify-center gap-1.5 text-[11px]">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-500/80" />
            256-bit Encrypted Session · FrashionCart S.A. (Pty) Ltd Reg No: 2026/019283/07
          </p>
          <p>
            <Link to="/" className="text-white/60 hover:text-white underline transition">
              Return to Marketplace Storefront
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
