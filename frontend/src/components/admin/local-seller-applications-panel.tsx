import { useEffect, useState } from "react";
import {
  listLocalSellerApplications,
  sellerApplicationStatusLabel,
  updateLocalSellerApplication,
  type AdminSellerApplication,
  type SellerApplicationStatus,
} from "@/lib/seller-applications";
import { useAuth } from "@/lib/auth-store";

export function LocalSellerApplicationsPanel() {
  const { refreshUser } = useAuth();
  const [applications, setApplications] = useState<AdminSellerApplication[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const reload = async () => {
    setLoading(true);
    setError("");
    try {
      setApplications(await listLocalSellerApplications());
    } catch (loadError) {
      console.error("Could not load local seller applications", loadError);
      setError("Local seller applications could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const updateStatus = async (
    applicationId: string,
    status: "action_required" | "approved" | "rejected",
  ) => {
    const reason = reasons[applicationId]?.trim() ?? "";
    if ((status === "action_required" || status === "rejected") && reason.length < 3) {
      setError("Enter at least three characters of reason before requesting changes or rejecting.");
      return;
    }
    setPendingId(applicationId);
    setError("");
    try {
      await updateLocalSellerApplication(applicationId, status, reason);
      await refreshUser();
      await reload();
    } catch (updateError) {
      console.error("Could not update local seller application", updateError);
      setError("The local application status could not be updated.");
    } finally {
      setPendingId(null);
    }
  };

  return (
    <section>
      <div className="mb-6">
        <p className="eyebrow mb-2">Browser-local review</p>
        <h1 className="font-display text-4xl">Seller applications</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Changes are saved in this browser only and are not sent to an external service.
        </p>
      </div>
      {error && (
        <p role="alert" className="mb-4 border-l-2 border-destructive px-3 py-2 text-sm">
          {error}
        </p>
      )}
      {loading ? (
        <p className="py-10 text-sm text-muted-foreground">Loading local applications…</p>
      ) : applications.length === 0 ? (
        <p className="border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          No seller applications have been saved in this browser.
        </p>
      ) : (
        <div className="space-y-4">
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              reason={reasons[application.id] ?? ""}
              pending={pendingId === application.id}
              onReasonChange={(reason) =>
                setReasons((current) => ({ ...current, [application.id]: reason }))
              }
              onStatusChange={(status) => void updateStatus(application.id, status)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ApplicationCard({
  application,
  reason,
  pending,
  onReasonChange,
  onStatusChange,
}: {
  application: AdminSellerApplication;
  reason: string;
  pending: boolean;
  onReasonChange: (reason: string) => void;
  onStatusChange: (status: "action_required" | "approved" | "rejected") => void;
}) {
  const canReview: SellerApplicationStatus[] = ["submitted", "under_review", "action_required"];
  const storeName = String(application.store_details.store_name ?? "New application");

  return (
    <article className="border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">{application.application_number}</p>
          <h2 className="font-display text-2xl">{storeName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {application.applicantName} · {application.applicantEmail || "Local profile"} ·{" "}
            {application.seller_type.replaceAll("_", " ")}
          </p>
        </div>
        <span className="border border-border px-3 py-1 text-xs capitalize">
          {sellerApplicationStatusLabel(application.status)}
        </span>
      </div>
      {canReview.includes(application.status) && (
        <div className="mt-5 border-t border-border pt-4">
          <label className="block text-xs text-muted-foreground">
            Reason for requesting changes or rejecting
            <input
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              className="mt-2 min-h-10 w-full border border-border bg-background px-3 text-sm text-foreground"
              maxLength={500}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onStatusChange("approved")}
              disabled={pending}
              className="min-h-10 bg-foreground px-4 text-xs uppercase tracking-wider text-background disabled:opacity-50"
            >
              Approve locally
            </button>
            <button
              type="button"
              onClick={() => onStatusChange("action_required")}
              disabled={pending || reason.trim().length < 3}
              className="min-h-10 border border-border px-4 text-xs uppercase tracking-wider disabled:opacity-50"
            >
              Request changes
            </button>
            <button
              type="button"
              onClick={() => onStatusChange("rejected")}
              disabled={pending || reason.trim().length < 3}
              className="min-h-10 border border-border px-4 text-xs uppercase tracking-wider text-destructive disabled:opacity-50"
            >
              Reject locally
            </button>
          </div>
        </div>
      )}
      {application.status === "action_required" && application.action_required_reason && (
        <p className="mt-4 border-l-2 border-border pl-3 text-sm text-muted-foreground">
          Requested changes: {application.action_required_reason}
        </p>
      )}
      {application.status === "rejected" && application.rejection_reason && (
        <p className="mt-4 border-l-2 border-destructive pl-3 text-sm text-muted-foreground">
          Rejection reason: {application.rejection_reason}
        </p>
      )}
    </article>
  );
}
