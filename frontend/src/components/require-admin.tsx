import { Link } from "@tanstack/react-router";
import { LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-store";
import { getCurrentFirebaseUser } from "@/lib/firebase-auth";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

async function verifyAdminAccess() {
  const firebaseUser = getCurrentFirebaseUser();
  if (!firebaseUser) return false;

  const idToken = await firebaseUser.getIdToken();
  const response = await fetch("/api/admin/verify", {
    method: "GET",
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (!response.ok) return false;

  try {
    const payload = await response.json();
    return Boolean(payload.authorized);
  } catch {
    return false;
  }
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    const runCheck = async () => {
      if (!ready) return;
      if (!user) {
        if (active) {
          setChecking(false);
          setAuthorized(false);
        }
        return;
      }

      try {
        const isAllowed = await verifyAdminAccess();
        if (active) {
          setAuthorized(isAllowed);
          setChecking(false);
        }
      } catch {
        if (active) {
          setAuthorized(false);
          setChecking(false);
        }
      }
    };

    void runCheck();
    return () => {
      active = false;
    };
  }, [ready, user]);

  if (!ready || checking) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Verifying admin access…
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="mb-4 flex justify-center text-amber-500">
            <ShieldAlert className="h-10 w-10" />
          </div>
          <div className="eyebrow mb-3">Admin access required</div>
          <h1 className="font-display text-4xl">Sign in with Google</h1>
          <p className="mt-4 text-sm text-muted-foreground">
            This area is restricted to authorized FrashionCart administrators.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link
              to="/admin/login"
              className="bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background"
            >
              Admin login
            </Link>
            <Link
              to="/"
              className="border border-border px-6 py-3 text-[11px] uppercase tracking-widest"
            >
              Home
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const hasAdminRole = user.role === "admin" || user.role === "super_admin";

  if (!hasAdminRole || !authorized) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="mb-4 flex justify-center text-red-500">
            <ShieldCheck className="h-10 w-10" />
          </div>
          <div className="eyebrow mb-3">403 · Access denied</div>
          <h1 className="font-display text-5xl">Unauthorized account</h1>
          <p className="mt-4 text-sm text-muted-foreground">
            This Google account does not have administrator permissions for FrashionCart.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link
              to="/admin/login"
              className="bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background"
            >
              Try another Google account
            </Link>
            <Link
              to="/account"
              className="border border-border px-6 py-3 text-[11px] uppercase tracking-widest"
            >
              My account
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return <>{children}</>;
}
