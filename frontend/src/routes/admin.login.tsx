import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Chrome, LoaderCircle, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";
import { getAuth } from "firebase/auth";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Admin Login — FrashionCart" }] }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { user, ready, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ready && user && (user.role === "admin" || user.role === "super_admin")) {
      void navigate({ to: "/admin" });
    }
  }, [navigate, ready, user]);

  const handleGoogleLogin = async () => {
    setError("");
    setPending(true);

    try {
      const result = await loginWithGoogle({ rememberMe: true });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        setError("Unable to verify your Google account for admin access.");
        return;
      }

      const firebaseToken = await currentUser.getIdToken();
      const response = await fetch("/api/admin/verify", {
        method: "GET",
        headers: { Authorization: `Bearer ${firebaseToken}` },
      });

      if (!response.ok) {
        setError("This Google account is not authorized for FrashionCart admin access.");
        return;
      }

      void navigate({ to: "/admin" });
    } catch {
      setError("Google admin sign-in failed. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="flex justify-center">
          <Wordmark size="sm" />
        </div>

        <div className="mt-8 text-center">
          <div className="mb-3 flex justify-center text-emerald-600">
            <ShieldCheck className="h-10 w-10" />
          </div>
          <h1 className="font-display text-4xl">Admin access</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Use your authorized FrashionCart Google account to continue.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={pending}
          className="mt-8 flex w-full items-center justify-center gap-3 border border-border bg-background px-4 py-3 text-sm font-medium text-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <Chrome className="h-4 w-4" />
          )}
          {pending ? "Connecting to Google…" : "Continue with Google"}
        </button>

        {error ? (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/20 dark:text-red-200">
            {error}
          </p>
        ) : null}

        <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Google-only access. No email or password sign-in is available for administrators.
        </div>
      </div>
    </main>
  );
}
