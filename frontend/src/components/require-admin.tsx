import { Link, useNavigate } from "@tanstack/react-router";
import {
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-store";
import { Wordmark } from "./wordmark";

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready, loginAdmin } = useAuth();
  const [checking, setChecking] = useState(true);

  // Inline Login State
  const [email, setEmail] = useState("support@frashioncart.co.za");
  const [password, setPassword] = useState("FrashionCart@2026");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready) setChecking(false);
  }, [ready]);

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await loginAdmin(email, password);
      if (!result.ok) {
        setError(result.error);
      }
    } catch (err) {
      setError("An unexpected error occurred during authentication.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!ready || checking) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center text-white">
        <div className="flex items-center gap-3 text-sm text-amber-400">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          <span>Verifying administrator privileges & session…</span>
        </div>
      </div>
    );
  }

  // Not logged in or not an admin -> show immediate interactive login portal
  if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] flex flex-col justify-between text-white selection:bg-amber-500/30 selection:text-amber-200 px-4 py-8">
        <header className="border-b border-white/10 pb-4 max-w-4xl mx-auto w-full flex items-center justify-between">
          <Link to="/">
            <Wordmark size="sm" />
          </Link>
          <Link to="/" className="text-xs text-white/50 hover:text-white transition">
            Storefront
          </Link>
        </header>

        <main className="mx-auto max-w-md w-full my-8">
          <div className="rounded-xl border border-white/10 bg-[#141414] p-8 shadow-2xl backdrop-blur-xl">
            <div className="text-center mb-6">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Lock className="h-7 w-7" />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-0.5 text-[10px] font-semibold tracking-widest uppercase text-amber-400 mb-2">
                Restricted Administration
              </div>
              <h1 className="font-display text-2xl text-white">Administrator Sign In</h1>
              <p className="mt-1 text-xs text-white/50">
                Enter authorized credentials to access the Executive Control Center.
              </p>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <div className="flex-1 leading-relaxed">{error}</div>
              </div>
            )}

            <form onSubmit={handleInlineLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium tracking-wider uppercase text-white/70 mb-1">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="support@frashioncart.co.za"
                    required
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-9 py-2 text-xs text-white placeholder:text-white/30 outline-none transition focus:border-amber-500/60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium tracking-wider uppercase text-white/70 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-9 py-2 text-xs text-white placeholder:text-white/30 outline-none transition focus:border-amber-500/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-black transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-500/10"
              >
                {loading ? (
                  <span>Authenticating…</span>
                ) : (
                  <>
                    <span>Enter Control Center</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick One-Click Provisioned Accounts */}
            <div className="mt-6 border-t border-white/10 pt-4">
              <div className="text-[10px] uppercase tracking-wider text-white/40 mb-2">
                Configured Administrator Accounts:
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("support@frashioncart.co.za");
                    setPassword("FrashionCart@2026");
                  }}
                  className="w-full flex items-center justify-between rounded border border-white/5 bg-white/[0.02] p-2 text-left text-[11px] hover:border-amber-500/30 hover:bg-white/[0.05] transition cursor-pointer"
                >
                  <div>
                    <span className="font-medium text-white/90">Chief Operations Executive</span>
                    <span className="block text-[10px] text-white/40">support@frashioncart.co.za</span>
                  </div>
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-400 uppercase">
                    Super Admin
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEmail("finance@frashioncart.co.za");
                    setPassword("Finance@2026");
                  }}
                  className="w-full flex items-center justify-between rounded border border-white/5 bg-white/[0.02] p-2 text-left text-[11px] hover:border-amber-500/30 hover:bg-white/[0.05] transition cursor-pointer"
                >
                  <div>
                    <span className="font-medium text-white/90">Marketplace Settlement Officer</span>
                    <span className="block text-[10px] text-white/40">finance@frashioncart.co.za</span>
                  </div>
                  <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400 uppercase">
                    Finance
                  </span>
                </button>
              </div>
            </div>
          </div>
        </main>

        <footer className="border-t border-white/10 pt-4 max-w-4xl mx-auto w-full text-center text-[11px] text-white/30">
          FrashionCart S.A. (Pty) Ltd · 256-bit Encrypted Session · Strictly Confidential
        </footer>
      </div>
    );
  }

  return <>{children}</>;
}
