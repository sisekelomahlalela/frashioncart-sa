import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Local Admin Login — FrashionCart" }] }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { user, ready, loginLocally } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && user && (user.role === "admin" || user.role === "super_admin")) {
      void navigate({ to: "/admin" });
    }
  }, [navigate, ready, user]);

  const enterLocalAdmin = async () => {
    const result = await loginLocally({ role: "admin" });
    if (result.ok) void navigate({ to: "/admin" });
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
          <h1 className="font-display text-4xl">Local admin demo</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Enter the local admin view. This demo role is not secure and must not be used in
            production.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void enterLocalAdmin()}
          className="mt-8 w-full border border-border bg-background px-4 py-3 text-sm font-medium text-foreground transition hover:bg-secondary"
        >
          Continue as local admin
        </button>
        <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Profile and application data stays in this browser.
        </p>
      </div>
    </main>
  );
}
