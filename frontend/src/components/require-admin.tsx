import { Link } from "@tanstack/react-router";
import { LoaderCircle, ShieldAlert, Lock, ArrowRight } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-store";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Wordmark } from "./wordmark";

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (ready) setChecking(false);
  }, [ready]);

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

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] flex flex-col justify-between text-white">
        <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <Wordmark size="sm" />
          <Link to="/" className="text-xs text-white/50 hover:text-white transition">
            Marketplace
          </Link>
        </header>

        <main className="mx-auto max-w-md px-6 py-20 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <Lock className="h-8 w-8" />
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[11px] font-medium tracking-widest uppercase text-amber-400 mb-4">
            Authentication Required
          </div>
          <h1 className="font-display text-4xl text-white">Restricted Access</h1>
          <p className="mt-4 text-sm text-white/60 leading-relaxed">
            The FrashionCart Administration & Governance Dashboard requires verified administrator credentials.
          </p>
          <Link
            to="/admin/login"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-xs font-semibold uppercase tracking-widest text-black transition hover:bg-amber-400 shadow-lg shadow-amber-500/10"
          >
            <span>Administrator Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </main>

        <footer className="border-t border-white/10 px-6 py-6 text-center text-xs text-white/30">
          FrashionCart S.A. Executive Administration · Strictly Confidential
        </footer>
      </div>
    );
  }

  if (user.role !== "admin" && user.role !== "super_admin") {
    return (
      <div className="min-h-screen bg-[#0d0d0d] flex flex-col justify-between text-white">
        <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <Wordmark size="sm" />
          <Link to="/" className="text-xs text-white/50 hover:text-white transition">
            Marketplace
          </Link>
        </header>

        <main className="mx-auto max-w-md px-6 py-20 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-[11px] font-medium tracking-widest uppercase text-red-400 mb-4">
            403 · Forbidden
          </div>
          <h1 className="font-display text-4xl text-white">Access Denied</h1>
          <p className="mt-4 text-sm text-white/60 leading-relaxed">
            Your current account ({user.email}) does not possess the required administrator privileges to view this control center.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/admin/login"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-black transition hover:bg-amber-400 shadow-lg shadow-amber-500/10 w-full sm:w-auto"
            >
              Sign In with Admin Account
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-lg border border-white/10 px-5 py-2.5 text-xs uppercase tracking-widest text-white/70 hover:bg-white/5 hover:text-white transition w-full sm:w-auto"
            >
              Return to Storefront
            </Link>
          </div>
        </main>

        <footer className="border-t border-white/10 px-6 py-6 text-center text-xs text-white/30">
          Logged as {user.email} ({user.role}) · FrashionCart S.A.
        </footer>
      </div>
    );
  }

  return <>{children}</>;
}
