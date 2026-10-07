import { Link } from "@tanstack/react-router";
import { LoaderCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-store";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (ready) setChecking(false);
  }, [ready]);

  if (!ready || checking) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Checking local profile…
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
          <div className="eyebrow mb-3">Local admin access required</div>
          <h1 className="font-display text-4xl">Enter the local admin demo</h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Local demo profiles are stored only in this browser.
          </p>
          <Link
            to="/admin/login"
            className="mt-8 inline-flex bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background"
          >
            Admin login
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (user.role !== "admin" && user.role !== "super_admin") {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-md px-6 py-24 text-center">
          <div className="mb-4 flex justify-center text-red-500">
            <ShieldCheck className="h-10 w-10" />
          </div>
          <div className="eyebrow mb-3">403 · Access denied</div>
          <h1 className="font-display text-5xl">Not a local admin profile</h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Use the local admin demo login to access this development-only dashboard.
          </p>
          <Link
            to="/admin/login"
            className="mt-8 inline-flex bg-foreground px-6 py-3 text-[11px] uppercase tracking-widest text-background"
          >
            Local admin login
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return <>{children}</>;
}
