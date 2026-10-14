import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, CircleCheck, Clock3, FileClock, LoaderCircle, Download } from "lucide-react";
import { RequireRole } from "@/components/require-role";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/lib/auth-store";
import { loadMySellerApplication, sellerApplicationStatusLabel } from "@/lib/seller-applications";
import type { SellerApplication } from "@/lib/seller-applications";
import { printSellerApplicationPdf } from "@/lib/seller-application-pdf";

export const Route = createFileRoute("/seller/application")({
  head: () => ({ meta: [{ title: "Seller application status — FrashionCart" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller"]}>
      <SellerApplicationStatus />
    </RequireRole>
  ),
});

function SellerApplicationStatus() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [application, setApplication] = useState<SellerApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    void loadMySellerApplication(user.id)
      .then((result) => {
        if (active) setApplication(result);
      })
      .catch(() => {
        if (active) setError("We couldn't load your application. Please try again.");
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (user?.role === "seller" && user.sellerStatus === "approved") {
      void navigate({ to: "/seller" });
    }
  }, [navigate, user]);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      await refreshUser();
      if (user) setApplication(await loadMySellerApplication(user.id));
    } catch {
      setError("We couldn't refresh your application. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const status = application?.status ?? (user?.brandStatus === "suspended" ? "suspended" : null);
  const description =
    status === "submitted" || status === "under_review"
      ? "Your application has been received and is currently under review by FrashionCart administrators. You will be notified as soon as your merchant storefront is approved."
      : status === "action_required"
        ? "We need a little more information before we can continue reviewing your application."
        : status === "rejected"
          ? "Your application was not approved. Review the reason below and contact FrashionCart if you have questions."
          : status === "suspended"
            ? "Your seller access is currently suspended. Check your email for details or contact FrashionCart support."
            : "Your seller application is not available yet.";

  if (loading && !application) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <LoaderCircle
          className="h-5 w-5 animate-spin text-primary"
          aria-label="Loading application"
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center border-b border-border px-5 sm:px-8">
        <Link to="/" aria-label="FrashionCart home">
          <Wordmark />
        </Link>
      </header>
      <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 md:py-20">
        <div className="eyebrow mb-3 text-primary">Seller application</div>
        <h1 className="font-display text-5xl">Your application status.</h1>
        {error && (
          <p
            role="alert"
            className="mt-6 border-l-2 border-destructive px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="mt-10 border-y border-border py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow mb-2">Status</p>
              <p className="font-display text-3xl capitalize">
                {status ? sellerApplicationStatusLabel(status) : "Not started"}
              </p>
            </div>
            {status && (
              <span className="grid h-12 w-12 place-items-center border border-primary/30 text-primary">
                {status === "approved" ? (
                  <CircleCheck className="h-5 w-5" />
                ) : status === "submitted" || status === "under_review" ? (
                  <Clock3 className="h-5 w-5" />
                ) : (
                  <FileClock className="h-5 w-5" />
                )}
              </span>
            )}
          </div>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
          {application?.application_number && (
            <dl className="mt-7 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <div>
                <dt className="eyebrow mb-1">Application ID</dt>
                <dd className="font-mono text-sm">{application.application_number}</dd>
              </div>
              <div>
                <dt className="eyebrow mb-1">Submitted</dt>
                <dd className="text-sm">
                  {application.submitted_at
                    ? new Date(application.submitted_at).toLocaleDateString("en-ZA", {
                        dateStyle: "long",
                      })
                    : "Not submitted"}
                </dd>
              </div>
            </dl>
          )}
        </div>
        {(application?.action_required_reason ||
          application?.rejection_reason ||
          (status === "suspended" && user?.sellerApplicationRejectionReason)) && (
          <div className="mt-6 border border-border bg-secondary/40 p-5">
            <p className="eyebrow mb-2">Next steps</p>
            <p className="text-sm leading-6">
              {application?.action_required_reason ||
                application?.rejection_reason ||
                user?.sellerApplicationRejectionReason}
            </p>
          </div>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {status === "action_required" && (
            <Link
              to="/seller/onboarding"
              className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background"
            >
              Continue application <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {!application && !status && (
            <Link
              to="/seller/onboarding"
              className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background"
            >
              Start seller application <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => printSellerApplicationPdf(application, user)}
            className="inline-flex min-h-12 items-center gap-2 bg-card border border-border px-5 text-sm font-medium hover:bg-secondary transition-colors"
          >
            <Download className="h-4 w-4 text-primary" /> Download Application PDF
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="min-h-12 border border-border px-5 text-sm hover:bg-secondary transition-colors"
            disabled={loading}
          >
            Refresh status
          </button>
        </div>
      </section>
    </main>
  );
}
