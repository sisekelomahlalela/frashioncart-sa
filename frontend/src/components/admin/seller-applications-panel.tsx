import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Eye,
  FileText,
  LoaderCircle,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  addSellerApplicationNote,
  createSellerDocumentSignedUrl,
  listAdminSellerApplications,
  loadAdminSellerApplication,
  reviewSellerApplication,
  reviewSellerDocument,
  sellerApplicationStatusLabel,
  type AdminSellerApplication,
  type SellerDocumentRequirement,
  type SellerFieldRequirement,
} from "@/lib/seller-applications";
import { getSupabaseClient } from "@/lib/supabase/client";
import type {
  Json,
  SellerApplicationDocumentStatus,
  SellerApplicationStatus,
} from "@shared/types/database.types";

const FILTERS: Array<SellerApplicationStatus | "all"> = [
  "all",
  "draft",
  "submitted",
  "under_review",
  "action_required",
  "approved",
  "rejected",
  "suspended",
];

type ReviewDetails = Awaited<ReturnType<typeof loadAdminSellerApplication>>;

export function SellerApplicationsPanel() {
  const [applications, setApplications] = useState<AdminSellerApplication[]>([]);
  const [documentCounts, setDocumentCounts] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<ReviewDetails | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [showPayout, setShowPayout] = useState(false);
  const [showRequirementSettings, setShowRequirementSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const reload = async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await listAdminSellerApplications();
      setApplications(rows);
      if (rows.length) {
        const { data, error: documentError } = await getSupabaseClient()
          .from("seller_application_documents")
          .select("application_id,status")
          .in(
            "application_id",
            rows.map((row) => row.id),
          );
        if (documentError) throw documentError;
        const counts: Record<string, { total: number; verified: number }> = {};
        for (const document of data ?? []) {
          const current = counts[document.application_id] ?? { total: 0, verified: 0 };
          current.total += 1;
          if (document.status === "verified") current.verified += 1;
          counts[document.application_id] = current;
        }
        setDocumentCounts(
          Object.fromEntries(
            Object.entries(counts).map(([id, value]) => [
              id,
              `${value.verified} verified / ${value.total} uploaded`,
            ]),
          ),
        );
      } else {
        setDocumentCounts({});
      }
    } catch {
      setError(
        "Seller applications could not be loaded. Check the admin role and database policies.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetails(null);
      return;
    }
    let active = true;
    void loadAdminSellerApplication(selectedId)
      .then((result) => active && setDetails(result))
      .catch(() => active && setError("Application details could not be loaded."));
    return () => {
      active = false;
    };
  }, [selectedId]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((application) => {
      if (filter !== "all" && application.status !== filter) return false;
      return (
        !query ||
        [
          application.application_number,
          application.applicantName,
          application.applicantEmail,
          application.storeName,
        ].some((value) => value.toLowerCase().includes(query))
      );
    });
  }, [applications, filter, search]);

  const act = async (
    action: "start_review" | "request_changes" | "reject" | "approve" | "suspend" | "reactivate",
  ) => {
    if (!selectedId || pending) return;
    if (["request_changes", "reject", "suspend"].includes(action) && reason.trim().length < 3) {
      setError("Enter a reason before taking this action.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await reviewSellerApplication(selectedId, action, reason);
      setMessage(`Application ${action.replaceAll("_", " ")} completed.`);
      setReason("");
      await reload();
      setDetails(await loadAdminSellerApplication(selectedId));
    } catch {
      setError(
        "The application decision could not be saved. Check the current status and try again.",
      );
    } finally {
      setPending(false);
    }
  };

  const addNote = async () => {
    if (!selectedId || !note.trim() || pending) return;
    setPending(true);
    setError("");
    try {
      await addSellerApplicationNote(selectedId, note.trim());
      setNote("");
      setDetails(await loadAdminSellerApplication(selectedId));
      setMessage("Internal note added.");
    } catch {
      setError("The internal note could not be saved.");
    } finally {
      setPending(false);
    }
  };

  const documentAction = async (id: string, status: SellerApplicationDocumentStatus) => {
    if (pending) return;
    if (["rejected", "replacement_required"].includes(status) && reason.trim().length < 3) {
      setError("Enter a reason before rejecting or requesting a replacement document.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await reviewSellerDocument(id, status, reason);
      setReason("");
      setDetails(selectedId ? await loadAdminSellerApplication(selectedId) : null);
      setMessage(`Document marked ${status.replaceAll("_", " ")}.`);
    } catch {
      setError("The document review could not be saved.");
    } finally {
      setPending(false);
    }
  };

  const revealDocument = async (id: string, storagePath: string) => {
    setPending(true);
    setError("");
    try {
      const signedUrl = await createSellerDocumentSignedUrl(storagePath);
      setSignedUrls((current) => ({ ...current, [id]: signedUrl }));
    } catch {
      setError("A temporary private document link could not be created.");
    } finally {
      setPending(false);
    }
  };

  if (selectedId && details) {
    const { application, payout, documents, agreements, acceptances, events, notes } = details;
    const payoutRecord = jsonRecord(payout);
    const accountNumber = jsonString(payoutRecord, "account_number");
    const canReview = ["submitted", "under_review", "action_required"].includes(application.status);
    return (
      <section>
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setMessage("");
          }}
          className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> All applications
        </button>
        <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow mb-2">Seller application · {application.application_number}</p>
            <h1 className="font-display text-4xl">
              {details.application.store_details &&
              typeof details.application.store_details === "object" &&
              !Array.isArray(details.application.store_details)
                ? String(details.application.store_details.store_name ?? "New application")
                : "New application"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {sellerApplicationStatusLabel(application.status)} · {details.applicantName} ·{" "}
              {details.applicantEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="min-h-10 border border-border px-3 text-xs hover:bg-secondary"
          >
            Refresh
          </button>
        </div>
        {message && (
          <p
            role="status"
            className="mb-4 border-l-2 border-primary bg-primary/5 px-3 py-2 text-sm"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mb-4 border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            <ReviewBlock title="Personal information">
              <JsonDetails value={application.personal_details} />
            </ReviewBlock>
            <ReviewBlock title="Contact and verification">
              <dl className="divide-y divide-border">
                <Meta label="Account email" value={applicantEmail} />
                <Meta
                  label="Email verification"
                  value={
                    application.email_verified_at
                      ? `Verified ${new Date(application.email_verified_at).toLocaleDateString("en-ZA")}`
                      : "Not verified"
                  }
                />
                <Meta
                  label="Phone verification"
                  value={application.phone_verification_status.replaceAll("_", " ")}
                />
                {application.phone_verified_at && (
                  <Meta
                    label="Phone verified"
                    value={new Date(application.phone_verified_at).toLocaleDateString("en-ZA")}
                  />
                )}
              </dl>
              {application.phone_verification_status === "not_configured" && (
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  Phone verification is not enabled. This application does not imply a verified
                  phone number.
                </p>
              )}
            </ReviewBlock>
            <ReviewBlock title="Business information">
              <JsonDetails value={application.business_details} />
            </ReviewBlock>
            <ReviewBlock title="Store information">
              <JsonDetails value={application.store_details} />
            </ReviewBlock>
            <ReviewBlock title="Payout information">
              {payoutRecord ? (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Account holder · {jsonString(payoutRecord, "account_holder_name")}
                  </p>
                  <p className="mt-2 text-sm">
                    {jsonString(payoutRecord, "bank_name")} ·{" "}
                    {showPayout ? accountNumber : `••••${accountNumber.slice(-4)}`}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {jsonString(payoutRecord, "country")} · {jsonString(payoutRecord, "currency")}
                    {jsonString(payoutRecord, "branch_code")
                      ? ` · ${jsonString(payoutRecord, "branch_code")}`
                      : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPayout((current) => !current)}
                    className="mt-3 inline-flex min-h-9 items-center gap-2 text-xs text-primary underline underline-offset-4"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showPayout ? "Mask account number" : "Reveal account number"}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No payout details submitted.</p>
              )}
            </ReviewBlock>
            <ReviewBlock title="Documents">
              {documents.length ? (
                <div className="divide-y divide-border">
                  {documents.map((document) => (
                    <div key={document.id} className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">{document.file_name}</p>
                          <p className="mt-1 text-xs capitalize text-muted-foreground">
                            {document.document_type.replaceAll("_", " ")} · v{document.version} ·{" "}
                            {document.status.replaceAll("_", " ")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {signedUrls[document.id] ? (
                            <a
                              href={signedUrls[document.id]}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-primary underline"
                            >
                              Open private link
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void revealDocument(document.id, document.storage_path)
                              }
                              className="min-h-9 border border-border px-3 text-xs"
                            >
                              Create 60s link
                            </button>
                          )}
                        </div>
                      </div>
                      {document.rejection_reason && (
                        <p className="mt-2 text-xs text-destructive">
                          Reason: {document.rejection_reason}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void documentAction(document.id, "verified")}
                          className="min-h-9 border border-border px-3 text-xs hover:bg-secondary"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void documentAction(document.id, "rejected")}
                          className="min-h-9 border border-border px-3 text-xs hover:border-destructive hover:text-destructive"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => void documentAction(document.id, "replacement_required")}
                          className="min-h-9 border border-border px-3 text-xs hover:bg-secondary"
                        >
                          Request replacement
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No documents submitted.</p>
              )}
            </ReviewBlock>
            <ReviewBlock title="Agreements">
              <ul className="space-y-2">
                {agreements.map((agreement) => (
                  <li
                    key={agreement.id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span>
                      {agreement.title} · v{agreement.version}
                    </span>
                    <span
                      className={
                        acceptances.some(
                          (acceptance) => acceptance.agreement_version_id === agreement.id,
                        )
                          ? "text-primary"
                          : "text-destructive"
                      }
                    >
                      {acceptances.some(
                        (acceptance) => acceptance.agreement_version_id === agreement.id,
                      )
                        ? "Accepted"
                        : "Not accepted"}
                    </span>
                  </li>
                ))}
              </ul>
            </ReviewBlock>
            <ReviewBlock title="Audit history">
              <ul className="divide-y divide-border">
                {events.map((event) => (
                  <li key={event.id} className="py-3">
                    <p className="text-sm">{event.action.replaceAll("_", " ")}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(event.created_at).toLocaleString("en-ZA")} · {event.actor_type}
                    </p>
                    {event.is_seller_visible && visibleReason(event.metadata) && (
                      <p className="mt-1 text-xs">{visibleReason(event.metadata)}</p>
                    )}
                  </li>
                ))}
              </ul>
            </ReviewBlock>
            <ReviewBlock title="Internal notes">
              <ul className="mb-4 space-y-2">
                {notes.map((item) => (
                  <li key={item.id} className="border-l-2 border-border pl-3 text-sm">
                    <p>{item.note}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(item.created_at).toLocaleString("en-ZA")}
                    </p>
                  </li>
                ))}
              </ul>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Add an internal note"
                className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <button
                type="button"
                disabled={!note.trim() || pending}
                onClick={() => void addNote()}
                className="mt-2 min-h-10 border border-border px-4 text-xs disabled:opacity-50"
              >
                Add note
              </button>
            </ReviewBlock>
          </div>
          <aside className="h-fit border-y border-border py-5 xl:sticky xl:top-6">
            <p className="eyebrow mb-3">Application review</p>
            <label className="block">
              <span className="eyebrow mb-2 block">Reason / seller instructions</span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
                maxLength={2000}
                className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <div className="mt-4 grid gap-2">
              {application.status === "submitted" && (
                <ActionButton onClick={() => void act("start_review")} disabled={pending}>
                  Start review
                </ActionButton>
              )}
              {canReview && (
                <>
                  <ActionButton onClick={() => void act("request_changes")} disabled={pending}>
                    Request changes
                  </ActionButton>
                  <ActionButton onClick={() => void act("approve")} disabled={pending}>
                    Approve application
                  </ActionButton>
                  <ActionButton destructive onClick={() => void act("reject")} disabled={pending}>
                    Reject application
                  </ActionButton>
                </>
              )}
              {application.status === "approved" && (
                <ActionButton destructive onClick={() => void act("suspend")} disabled={pending}>
                  Suspend seller
                </ActionButton>
              )}
              {application.status === "suspended" && (
                <ActionButton onClick={() => void act("reactivate")} disabled={pending}>
                  Reactivate seller
                </ActionButton>
              )}
            </div>
            {pending && (
              <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                Saving review action
              </p>
            )}
            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-xs">
              <Meta label="Seller type" value={application.seller_type.replaceAll("_", " ")} />
              <Meta label="Country" value={application.country} />
              <Meta
                label="Created"
                value={new Date(application.created_at).toLocaleDateString("en-ZA")}
              />
              <Meta
                label="Submitted"
                value={
                  application.submitted_at
                    ? new Date(application.submitted_at).toLocaleDateString("en-ZA")
                    : "Not submitted"
                }
              />
              <Meta
                label="Last updated"
                value={new Date(application.updated_at).toLocaleDateString("en-ZA")}
              />
            </dl>
          </aside>
        </div>
      </section>
    );
  }

  const counts = applications.reduce<Record<string, number>>((all, application) => {
    all[application.status] = (all[application.status] ?? 0) + 1;
    return all;
  }, {});
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Seller verification</p>
          <h1 className="font-display text-4xl">Seller applications</h1>
        </div>
        <p className="text-sm text-muted-foreground">{applications.length} total</p>
      </div>
      {error && (
        <p
          role="alert"
          className="mb-4 border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mb-4 border-l-2 border-primary bg-primary/5 px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto]">
        <label className="relative">
          <Search className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, email, store, or application ID"
            className="min-h-11 w-full border-b border-border bg-transparent pl-6 pr-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <button
          type="button"
          onClick={() => void reload()}
          className="min-h-11 border border-border px-4 text-sm hover:bg-secondary"
        >
          Refresh
        </button>
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-2" aria-label="Application status filters">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`shrink-0 border px-3 py-2 text-xs capitalize ${filter === value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground/50"}`}
          >
            {value === "all" ? "All" : sellerApplicationStatusLabel(value)}
            {value !== "all" && <span className="ml-2 opacity-70">{counts[value] ?? 0}</span>}
          </button>
        ))}
      </div>
      <div className="mb-5 border-y border-border py-3">
        <button
          type="button"
          aria-expanded={showRequirementSettings}
          onClick={() => setShowRequirementSettings((current) => !current)}
          className="min-h-10 text-xs uppercase tracking-widest text-primary underline underline-offset-4"
        >
          {showRequirementSettings
            ? "Close requirement settings"
            : "Configure onboarding requirements"}
        </button>
        {showRequirementSettings && <RequirementSettings />}
      </div>
      <div className="overflow-x-auto border-y border-border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
              {[
                "Application ID",
                "Seller",
                "Store",
                "Type",
                "Country",
                "Date",
                "Status",
                "Verification",
              ].map((label) => (
                <th key={label} className="px-3 py-3 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-muted-foreground">
                  <LoaderCircle className="mx-auto h-5 w-5 animate-spin" />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-muted-foreground">
                  No applications match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((application) => (
                <tr
                  key={application.id}
                  className="border-b border-border/70 last:border-0 hover:bg-secondary/40"
                >
                  <td className="px-3 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(application.id);
                        setError("");
                        setMessage("");
                        setShowPayout(false);
                      }}
                      className="font-mono text-xs text-primary underline underline-offset-4"
                    >
                      {application.application_number}
                    </button>
                  </td>
                  <td className="px-3 py-4">
                    <p className="font-medium">{application.applicantName}</p>
                    <p className="text-xs text-muted-foreground">{application.applicantEmail}</p>
                  </td>
                  <td className="px-3 py-4">{application.storeName || "—"}</td>
                  <td className="px-3 py-4 capitalize">
                    {application.seller_type.replaceAll("_", " ")}
                  </td>
                  <td className="px-3 py-4">{application.country}</td>
                  <td className="px-3 py-4">
                    {new Date(application.created_at).toLocaleDateString("en-ZA")}
                  </td>
                  <td className="px-3 py-4 capitalize">
                    {sellerApplicationStatusLabel(application.status)}
                  </td>
                  <td className="px-3 py-4 text-xs text-muted-foreground">
                    {documentCounts[application.id] ?? "No documents"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ReviewBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-border bg-card p-4 sm:p-5">
      <h2 className="mb-4 border-b border-border pb-3 font-display text-2xl">{title}</h2>
      {children}
    </section>
  );
}

function JsonDetails({ value }: { value: unknown }) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return <p className="text-sm text-muted-foreground">No details submitted.</p>;
  const entries = Object.entries(value as Record<string, unknown>).filter(
    ([, item]) => item !== "" && item !== null && item !== undefined,
  );
  if (!entries.length)
    return <p className="text-sm text-muted-foreground">No details submitted.</p>;
  return (
    <dl className="divide-y divide-border">
      {entries.map(([key, item]) => (
        <Meta
          key={key}
          label={key.replaceAll("_", " ")}
          value={Array.isArray(item) ? item.join(", ") : String(item)}
        />
      ))}
    </dl>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-3 border-b border-border/70 py-2 last:border-0">
      <dt className="text-xs capitalize text-muted-foreground">{label}</dt>
      <dd className="max-w-[65%] break-words text-right text-xs">{value || "—"}</dd>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  destructive = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-10 items-center justify-center gap-2 border px-3 text-xs disabled:opacity-50 ${destructive ? "border-destructive/50 text-destructive hover:bg-destructive/5" : "border-border hover:bg-secondary"}`}
    >
      {destructive ? <X className="h-3.5 w-3.5" /> : <CircleCheck className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

function visibleReason(metadata: Json) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  const reason = metadata.reason;
  return typeof reason === "string" ? reason : "";
}

function jsonRecord(value: Json | null): Record<string, Json> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function jsonString(record: Record<string, Json> | null, key: string) {
  const value = record?.[key];
  return typeof value === "string" ? value : "";
}

function RequirementSettings() {
  const [documents, setDocuments] = useState<SellerDocumentRequirement[]>([]);
  const [fields, setFields] = useState<SellerFieldRequirement[]>([]);
  const [documentType, setDocumentType] = useState("");
  const [fieldSection, setFieldSection] = useState<SellerFieldRequirement["section"]>("personal");
  const [fieldKey, setFieldKey] = useState("");
  const [sellerType, setSellerType] = useState("");
  const [country, setCountry] = useState("");
  const [required, setRequired] = useState(true);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    setLoading(true);
    const supabase = getSupabaseClient();
    const [documentResult, fieldResult] = await Promise.all([
      supabase.from("seller_document_requirements").select("*"),
      supabase.from("seller_onboarding_field_requirements").select("*"),
    ]);
    if (documentResult.error || fieldResult.error) {
      setMessage("Requirement settings could not be loaded.");
    } else {
      setDocuments(documentResult.data ?? []);
      setFields(fieldResult.data ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    void reload();
  }, []);

  const addDocumentRequirement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!documentType.trim()) return;
    const { error } = await getSupabaseClient()
      .from("seller_document_requirements")
      .insert({
        document_type: documentType
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_"),
        seller_type: sellerType ? (sellerType as SellerType) : null,
        country: country.trim() || null,
        is_required: required,
        is_active: true,
      });
    if (error)
      setMessage(
        "This document requirement could not be added. Check for an existing matching rule.",
      );
    else {
      setDocumentType("");
      setMessage("Document requirement added.");
      await reload();
    }
  };

  const addFieldRequirement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!fieldKey.trim()) return;
    const normalizedFieldKey = fieldKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_");
    const supportedPayoutFields = [
      "account_holder_name",
      "bank_name",
      "account_number",
      "account_type",
      "branch_code",
      "country",
      "currency",
    ];
    if (fieldSection === "payout" && !supportedPayoutFields.includes(normalizedFieldKey)) {
      setMessage(
        "Payout requirements are limited to the supported account, bank, country, and currency fields.",
      );
      return;
    }
    const { error } = await getSupabaseClient()
      .from("seller_onboarding_field_requirements")
      .insert({
        section: fieldSection,
        field_key: normalizedFieldKey,
        seller_type: sellerType ? (sellerType as SellerType) : null,
        country: country.trim() || null,
        is_required: required,
        is_active: true,
      });
    if (error)
      setMessage("This field requirement could not be added. Check for an existing matching rule.");
    else {
      setFieldKey("");
      setMessage("Field requirement added.");
      await reload();
    }
  };

  const toggleRequirement = async (
    table: "seller_document_requirements" | "seller_onboarding_field_requirements",
    id: string,
    isRequired: boolean,
  ) => {
    const { error } = await getSupabaseClient()
      .from(table)
      .update({ is_required: !isRequired })
      .eq("id", id);
    if (error) setMessage("Requirement setting could not be updated.");
    else await reload();
  };

  const deactivateRequirement = async (
    table: "seller_document_requirements" | "seller_onboarding_field_requirements",
    id: string,
  ) => {
    const { error } = await getSupabaseClient()
      .from(table)
      .update({ is_active: false })
      .eq("id", id);
    if (error) setMessage("Requirement could not be disabled.");
    else await reload();
  };

  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-2">
      <section className="border border-border p-4">
        <h2 className="font-display text-2xl">Documents</h2>
        <form onSubmit={addDocumentRequirement} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="eyebrow mb-1 block">Document type</span>
            <input
              required
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
              className="min-h-10 w-full border-b border-border bg-transparent px-1 text-sm outline-none focus:border-primary"
              placeholder="e.g. proof_of_address"
            />
          </label>
          <SellerTypeSelect value={sellerType} onChange={setSellerType} />
          <label>
            <span className="eyebrow mb-1 block">Country (optional)</span>
            <input
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              className="min-h-10 w-full border-b border-border bg-transparent px-1 text-sm"
              placeholder="Any country"
            />
          </label>
          <label className="flex min-h-10 items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={required}
              onChange={(event) => setRequired(event.target.checked)}
            />
            Required
          </label>
          <button className="min-h-10 border border-border px-3 text-xs hover:bg-secondary">
            Add document rule
          </button>
        </form>
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {documents
            .filter((item) => item.is_active)
            .map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <span>
                  {item.document_type} · {item.seller_type ?? "all sellers"} ·{" "}
                  {item.country ?? "all countries"}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleRequirement(
                        "seller_document_requirements",
                        item.id,
                        item.is_required,
                      )
                    }
                    className="underline"
                  >
                    {item.is_required ? "Required" : "Optional"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void deactivateRequirement("seller_document_requirements", item.id)
                    }
                    className="text-destructive underline"
                  >
                    Disable
                  </button>
                </div>
              </li>
            ))}
        </ul>
      </section>
      <section className="border border-border p-4">
        <h2 className="font-display text-2xl">Fields</h2>
        <form onSubmit={addFieldRequirement} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label>
            <span className="eyebrow mb-1 block">Section</span>
            <select
              value={fieldSection}
              onChange={(event) =>
                setFieldSection(event.target.value as SellerFieldRequirement["section"])
              }
              className="min-h-10 w-full border-b border-border bg-background text-sm"
            >
              <option value="personal">Personal</option>
              <option value="business">Business</option>
              <option value="store">Store</option>
              <option value="payout">Payout</option>
            </select>
          </label>
          <label>
            <span className="eyebrow mb-1 block">Field key</span>
            <input
              required
              value={fieldKey}
              onChange={(event) => setFieldKey(event.target.value)}
              className="min-h-10 w-full border-b border-border bg-transparent px-1 text-sm"
              placeholder="e.g. tax_number"
            />
          </label>
          <SellerTypeSelect value={sellerType} onChange={setSellerType} />
          <label>
            <span className="eyebrow mb-1 block">Country (optional)</span>
            <input
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              className="min-h-10 w-full border-b border-border bg-transparent px-1 text-sm"
              placeholder="Any country"
            />
          </label>
          <label className="flex min-h-10 items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={required}
              onChange={(event) => setRequired(event.target.checked)}
            />
            Required
          </label>
          <button className="min-h-10 border border-border px-3 text-xs hover:bg-secondary">
            Add field rule
          </button>
        </form>
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {fields
            .filter((item) => item.is_active)
            .map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <span>
                  {item.section}.{item.field_key} · {item.seller_type ?? "all sellers"} ·{" "}
                  {item.country ?? "all countries"}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleRequirement(
                        "seller_onboarding_field_requirements",
                        item.id,
                        item.is_required,
                      )
                    }
                    className="underline"
                  >
                    {item.is_required ? "Required" : "Optional"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void deactivateRequirement("seller_onboarding_field_requirements", item.id)
                    }
                    className="text-destructive underline"
                  >
                    Disable
                  </button>
                </div>
              </li>
            ))}
        </ul>
      </section>
      {message && (
        <p role="status" className="text-xs text-muted-foreground lg:col-span-2">
          {loading ? "Loading requirements..." : message}
        </p>
      )}
      {loading && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
    </div>
  );
}

function SellerTypeSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="eyebrow mb-1 block">Seller type</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 w-full border-b border-border bg-background text-sm"
      >
        <option value="">All seller types</option>
        <option value="individual">Individual</option>
        <option value="sole_proprietor">Sole proprietor</option>
        <option value="company">Company</option>
        <option value="other">Other</option>
      </select>
    </label>
  );
}
