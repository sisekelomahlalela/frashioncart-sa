import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, CircleCheck, LoaderCircle, Save, Store } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useAuth } from "@/lib/auth-store";
import {
  acceptSellerAgreement,
  hasSavedPayout,
  loadMySellerApplication,
  loadSellerDocuments,
  loadSellerRequirements,
  saveSellerDraft,
  saveSellerPayout,
  submitSellerApplication,
  uploadSellerDocument,
  type SellerApplicationDraft,
  type SellerDocument,
} from "@/lib/seller-applications";
import { Wordmark } from "@/components/wordmark";

const STEPS = [
  "Account",
  "Personal details",
  "Business details",
  "Contact details",
  "Store details",
  "Banking & payouts",
  "Documents",
  "Agreements",
  "Review",
  "Application submitted",
];

const EMPTY_DRAFT: SellerApplicationDraft = {
  applicationId: null,
  sellerType: "individual",
  country: "South Africa",
  personalDetails: {},
  businessDetails: {},
  storeDetails: {},
};

const EMPTY_PAYOUT = {
  accountHolderName: "",
  bankName: "",
  accountNumber: "",
  accountType: "",
  branchCode: "",
  country: "South Africa",
  currency: "ZAR",
};

const asStringRecord = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, typeof entry === "string" ? entry : ""]),
  );
};

const asStoreRecord = (value: unknown): Record<string, string | string[]> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      typeof entry === "string" ||
      (Array.isArray(entry) && entry.every((item) => typeof item === "string"))
        ? entry
        : "",
    ]),
  );
};

function textValue(values: Record<string, unknown>, key: string) {
  const value = values[key];
  return typeof value === "string" ? value : "";
}

function setRecordValue<T extends Record<string, string | boolean | string[]>>(
  update: (value: T | ((current: T) => T)) => void,
  key: string,
  value: string | boolean | string[],
) {
  update((current) => ({ ...current, [key]: value }));
}

export function SellerOnboardingWizard() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const applicationIdRef = useRef<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [documents, setDocuments] = useState<SellerDocument[]>([]);
  const [requirements, setRequirements] = useState<
    Awaited<ReturnType<typeof loadSellerRequirements>>
  >({ fields: [], documents: [], agreements: [] });
  const [acceptedAgreements, setAcceptedAgreements] = useState<string[]>([]);
  const [payout, setPayout] = useState(EMPTY_PAYOUT);
  const [payoutSaved, setPayoutSaved] = useState(false);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [uploadType, setUploadType] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      try {
        const application = await loadMySellerApplication(user.id);
        if (!active) return;
        if (
          application &&
          ["submitted", "under_review", "approved", "rejected", "suspended"].includes(
            application.status,
          )
        ) {
          void navigate({ to: "/seller/application" });
          return;
        }
        if (application) {
          applicationIdRef.current = application.id;
          setDraft({
            applicationId: application.id,
            sellerType: application.seller_type,
            country: application.country,
            personalDetails: asStringRecord(application.personal_details),
            businessDetails: asStringRecord(application.business_details),
            storeDetails: asStoreRecord(application.store_details),
          });
          if (application.status === "action_required")
            setNotice(
              application.action_required_reason ?? "Please update the requested information.",
            );
        } else {
          setDraft((current) => ({
            ...current,
            personalDetails: {
              ...current.personalDetails,
              full_legal_name: `${user.firstName} ${user.lastName}`.trim(),
              email: user.email,
            },
          }));
        }
      } catch {
        if (active) setError("We couldn't load your saved application. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate, user]);

  useEffect(() => {
    if (!user || loading) return;
    let active = true;
    void loadSellerRequirements(draft.sellerType, draft.country)
      .then((result) => active && setRequirements(result))
      .catch(() => active && setError("Onboarding requirements could not be loaded."));
    return () => {
      active = false;
    };
  }, [draft.country, draft.sellerType, loading, user]);

  useEffect(() => {
    if (!user || loading) return;
    const hasDraftContent =
      Object.values(draft.personalDetails).some(Boolean) ||
      Object.values(draft.businessDetails).some(Boolean) ||
      Object.values(draft.storeDetails).some(Boolean);
    if (!hasDraftContent) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void saveSellerDraft({ ...draft, applicationId: applicationIdRef.current })
        .then((id) => {
          if (!active) return;
          applicationIdRef.current = id;
          setDraft((current) =>
            current.applicationId === id ? current : { ...current, applicationId: id },
          );
        })
        .catch(
          () => active && setError("Your latest changes couldn't be saved. Try Save progress."),
        );
    }, 900);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [draft, loading, user]);

  useEffect(() => {
    const applicationId = applicationIdRef.current;
    if (!applicationId || loading) return;
    let active = true;
    void Promise.all([loadSellerDocuments(applicationId), hasSavedPayout(applicationId)])
      .then(([loadedDocuments, hasPayout]) => {
        if (!active) return;
        setDocuments(loadedDocuments);
        setPayoutSaved(hasPayout);
      })
      .catch(() => active && setError("Saved application items couldn't be loaded."));
    return () => {
      active = false;
    };
  }, [draft.applicationId, loading]);

  useEffect(() => {
    const applicationId = applicationIdRef.current;
    if (!applicationId || loading) return;
    let active = true;
    void (async () => {
      const { data, error: acceptanceError } = await (
        await import("@/lib/supabase/client")
      )
        .getSupabaseClient()
        .from("seller_agreement_acceptances")
        .select("agreement_version_id")
        .eq("application_id", applicationId);
      if (!active) return;
      if (acceptanceError) setError("Agreement history couldn't be loaded.");
      else setAcceptedAgreements((data ?? []).map((item) => item.agreement_version_id));
    })();
    return () => {
      active = false;
    };
  }, [draft.applicationId, loading]);

  const requiredDocuments = useMemo(
    () => requirements.documents.filter((item) => item.is_required),
    [requirements.documents],
  );
  const requiredAgreements = useMemo(
    () => requirements.agreements.filter((item) => item.is_required),
    [requirements.agreements],
  );

  const saveProgress = async () => {
    if (!user) return null;
    setSaving(true);
    setError("");
    try {
      const id = await saveSellerDraft({ ...draft, applicationId: applicationIdRef.current });
      applicationIdRef.current = id;
      setDraft((current) =>
        current.applicationId === id ? current : { ...current, applicationId: id },
      );
      return id;
    } catch {
      setError("Your progress couldn't be saved. Please try again.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const savePayoutStep = async () => {
    if (payoutSaved && !payout.accountNumber) return true;
    if (
      !payout.accountHolderName.trim() ||
      !payout.bankName.trim() ||
      !payout.accountNumber.trim()
    ) {
      setError("Enter the account holder, bank, and account number to continue.");
      return false;
    }
    const id = applicationIdRef.current ?? (await saveProgress());
    if (!id) return false;
    setSaving(true);
    try {
      await saveSellerPayout(id, payout);
      setPayoutSaved(true);
      setPayout(EMPTY_PAYOUT);
      return true;
    } catch {
      setError("Payout details couldn't be saved securely. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const goNext = async () => {
    setError("");
    const sectionsByStep: Record<number, Array<"personal" | "business" | "store" | "payout">> = {
      1: ["personal"],
      2: ["business"],
      3: ["personal", "store"],
      4: ["store"],
      5: ["payout"],
    };
    const payoutValues: Record<string, string> = {
      account_holder_name: payout.accountHolderName,
      bank_name: payout.bankName,
      account_number: payout.accountNumber,
      account_type: payout.accountType,
      branch_code: payout.branchCode,
      country: payout.country,
      currency: payout.currency,
    };
    const missingRequirement = requirements.fields.find((requirement) => {
      if (!requirement.is_required || !sectionsByStep[step]?.includes(requirement.section))
        return false;
      if (requirement.section === "payout" && payoutSaved) return false;
      const source =
        requirement.section === "personal"
          ? draft.personalDetails
          : requirement.section === "business"
            ? draft.businessDetails
            : requirement.section === "store"
              ? draft.storeDetails
              : payoutValues;
      const value = source[requirement.field_key];
      return value === undefined || value === null || String(value).trim() === "";
    });
    if (missingRequirement) {
      setError(
        `Complete the required field: ${missingRequirement.field_key.replaceAll("_", " ")}.`,
      );
      return;
    }
    if (step === 1 && !draft.personalDetails.full_legal_name?.trim()) {
      setError("Enter your full legal name to continue.");
      return;
    }
    if (
      step === 2 &&
      draft.sellerType === "company" &&
      !textValue(draft.businessDetails, "legal_business_name").trim()
    ) {
      setError("Enter the legal business name to continue.");
      return;
    }
    if (step === 4 && !textValue(draft.storeDetails, "store_name").trim()) {
      setError("Enter a store name to continue.");
      return;
    }
    if (step === 4) {
      const id = await saveProgress();
      if (!id) return;
    }
    if (step >= 1 && step <= 3) {
      const id = await saveProgress();
      if (!id) return;
    }
    if (step === 5 && !(await savePayoutStep())) return;
    if (step < 8) setStep((current) => current + 1);
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(0, current - 1));
  };

  const acceptAgreement = async (agreementId: string, checked: boolean) => {
    setError("");
    if (!checked) {
      setAcceptedAgreements((current) => current.filter((id) => id !== agreementId));
      return;
    }
    const id = applicationIdRef.current ?? (await saveProgress());
    if (!id) return;
    try {
      await acceptSellerAgreement(id, agreementId);
      setAcceptedAgreements((current) => [...new Set([...current, agreementId])]);
    } catch {
      setError("Your agreement acceptance couldn't be saved. Please try again.");
    }
  };

  const uploadDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !user) return;
    const id = applicationIdRef.current ?? (await saveProgress());
    if (!id) return;
    setUploadingDocument(true);
    setError("");
    try {
      const document = await uploadSellerDocument(
        id,
        user.id,
        uploadType || "identity_document",
        file,
      );
      setDocuments((current) => [document, ...current]);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "The document couldn't be uploaded.",
      );
    } finally {
      setUploadingDocument(false);
    }
  };

  const submit = async () => {
    const id = applicationIdRef.current ?? (await saveProgress());
    if (!id) return;
    if (
      requiredDocuments.some(
        (required) =>
          !documents.some(
            (document) =>
              document.document_type === required.document_type &&
              ["uploaded", "under_review", "verified"].includes(document.status),
          ),
      )
    ) {
      setError("Upload each required document before submitting.");
      setStep(6);
      return;
    }
    if (requiredAgreements.some((agreement) => !acceptedAgreements.includes(agreement.id))) {
      setError("Accept each required agreement before submitting.");
      setStep(7);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await saveSellerDraft({ ...draft, applicationId: id });
      await submitSellerApplication(id);
      await refreshUser();
      setStep(9);
    } catch {
      setError("Your application couldn't be submitted. Review the required fields and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!user || loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <LoaderCircle
          className="h-5 w-5 animate-spin text-primary"
          aria-label="Loading application"
        />
      </main>
    );
  }

  if (step === 9) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <Header />
        <section className="mx-auto max-w-2xl px-5 py-20 text-center sm:py-28">
          <CircleCheck className="mx-auto mb-6 h-10 w-10 text-primary" />
          <p className="eyebrow mb-3 text-primary">Application submitted</p>
          <h1 className="font-display text-5xl">Your label is in review.</h1>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-6 text-muted-foreground">
            Your seller application has been submitted. We’ll contact you if we need anything else.
            Your store won’t be activated until it is approved.
          </p>
          <Link
            to="/seller/application"
            className="mt-8 inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background"
          >
            View application status <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Header />
      <div className="mx-auto max-w-[1120px] px-5 py-8 sm:px-8 md:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-2 text-primary">Seller application</p>
            <h1 className="font-display text-4xl sm:text-5xl">Let’s set up your store.</h1>
          </div>
          <button
            type="button"
            onClick={() => void saveProgress()}
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 border border-border px-4 text-sm hover:bg-secondary disabled:opacity-60"
          >
            {saving ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save progress
          </button>
        </div>
        <ol className="mb-8 grid grid-cols-5 gap-x-2 gap-y-4 border-y border-border py-5 lg:grid-cols-10">
          {STEPS.slice(0, 9).map((label, index) => (
            <li key={label} className="min-w-0">
              <button
                type="button"
                onClick={() => index < step && setStep(index)}
                disabled={index >= step}
                className={`flex w-full items-center gap-2 text-left text-xs disabled:cursor-default ${index === step ? "text-primary" : index < step ? "text-foreground" : "text-muted-foreground"}`}
                aria-current={index === step ? "step" : undefined}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center border text-[10px] ${index === step ? "border-primary bg-primary text-primary-foreground" : index < step ? "border-primary/50" : "border-border"}`}
                >
                  {index < step ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <span className="hidden truncate sm:block">{label}</span>
              </button>
            </li>
          ))}
        </ol>
        <section className="grid gap-8 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0 border-y border-border py-7 sm:py-9">
            <p className="eyebrow mb-2">Step {step + 1} of 9</p>
            <h2 className="font-display text-3xl sm:text-4xl">
              {step === 0 ? "Your FrashionCart account" : STEPS[step]}
            </h2>
            <p className="mt-2 mb-7 max-w-xl text-sm leading-6 text-muted-foreground">
              {stepDescription(step)}
            </p>
            {notice && (
              <p
                className="mb-5 border-l-2 border-primary bg-primary/5 px-4 py-3 text-sm"
                role="status"
              >
                {notice}
              </p>
            )}
            {error && (
              <p
                className="mb-5 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
                role="alert"
              >
                {error}
              </p>
            )}
            <StepContent
              step={step}
              user={user}
              draft={draft}
              setDraft={setDraft}
              payout={payout}
              setPayout={setPayout}
              payoutSaved={payoutSaved}
              requirements={requirements}
              documents={documents}
              acceptedAgreements={acceptedAgreements}
              uploadType={uploadType}
              setUploadType={setUploadType}
              uploadingDocument={uploadingDocument}
              uploadDocument={uploadDocument}
              acceptAgreement={acceptAgreement}
              setStep={setStep}
            />
            {step !== 0 && step !== 8 && (
              <div className="mt-9 flex items-center justify-between gap-3 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-12 border border-border px-5 text-sm hover:bg-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void goNext()}
                  disabled={saving || uploadingDocument}
                  className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background disabled:opacity-60"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null} Continue{" "}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
            {step === 0 && (
              <div className="mt-9 flex justify-end border-t border-border pt-5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background"
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
            {step === 8 && (
              <div className="mt-9 flex items-center justify-between gap-3 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={goBack}
                  className="min-h-12 border border-border px-5 text-sm hover:bg-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={submitting || saving}
                  className="inline-flex min-h-12 items-center gap-2 bg-foreground px-5 text-sm text-background disabled:opacity-60"
                >
                  {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null} Submit
                  Seller Application
                </button>
              </div>
            )}
          </div>
          <aside className="self-start border-t border-border py-5 md:sticky md:top-6">
            <p className="eyebrow mb-3">Application checklist</p>
            <ol className="space-y-2 text-xs text-muted-foreground">
              {STEPS.slice(0, 9).map((label, index) => (
                <li key={label} className={index === step ? "font-medium text-foreground" : ""}>
                  {String(index + 1).padStart(2, "0")} · {label}
                </li>
              ))}
            </ol>
            <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
              Your progress is saved to your FrashionCart account. Sensitive payout details are
              stored separately and never saved in this browser.
            </p>
          </aside>
        </section>
      </div>
    </main>
  );
}

function StepContent({
  step,
  user,
  draft,
  setDraft,
  payout,
  setPayout,
  payoutSaved,
  requirements,
  documents,
  acceptedAgreements,
  uploadType,
  setUploadType,
  uploadingDocument,
  uploadDocument,
  acceptAgreement,
  setStep,
}: {
  step: number;
  user: NonNullable<ReturnType<typeof useAuth>["user"]>;
  draft: SellerApplicationDraft;
  setDraft: React.Dispatch<React.SetStateAction<SellerApplicationDraft>>;
  payout: typeof EMPTY_PAYOUT;
  setPayout: React.Dispatch<React.SetStateAction<typeof EMPTY_PAYOUT>>;
  payoutSaved: boolean;
  requirements: Awaited<ReturnType<typeof loadSellerRequirements>>;
  documents: SellerDocument[];
  acceptedAgreements: string[];
  uploadType: string;
  setUploadType: (value: string) => void;
  uploadingDocument: boolean;
  uploadDocument: (event: ChangeEvent<HTMLInputElement>) => void;
  acceptAgreement: (agreementId: string, checked: boolean) => void;
  setStep: (value: number) => void;
}) {
  const requiredDocuments = requirements.documents.filter((item) => item.is_required);
  const requiredAgreements = requirements.agreements.filter((item) => item.is_required);
  const setPersonal = (key: string, value: string) =>
    setDraft((current) => ({
      ...current,
      personalDetails: { ...current.personalDetails, [key]: value },
    }));
  const setBusiness = (key: string, value: string | boolean) =>
    setDraft((current) => ({
      ...current,
      businessDetails: { ...current.businessDetails, [key]: value },
    }));
  const setStore = (key: string, value: string | string[]) =>
    setDraft((current) => ({
      ...current,
      storeDetails: { ...current.storeDetails, [key]: value },
    }));
  const fullName = textValue(draft.personalDetails, "full_legal_name");
  const url = (value: string) => (value.startsWith("https://") ? value : "");

  if (step === 0)
    return (
      <div className="divide-y divide-border">
        <SummaryRow label="Name" value={fullName || `${user.firstName} ${user.lastName}`} />
        <SummaryRow
          label="Email"
          value={user.email}
          detail={
            user.emailVerified
              ? "Verified by Supabase Auth"
              : "Confirm your email before submitting"
          }
        />
        <SummaryRow
          label="Account type"
          value="Seller applicant"
          detail="Your seller access stays inactive until an administrator approves your application."
        />
      </div>
    );

  if (step === 1)
    return (
      <div className="space-y-5">
        <fieldset>
          <legend className="eyebrow mb-3">Seller type</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["individual", "Individual"],
                ["sole_proprietor", "Sole proprietor"],
                ["company", "Registered business / company"],
                ["other", "Other"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex min-h-12 cursor-pointer items-center gap-3 border px-3 text-sm ${draft.sellerType === value ? "border-primary bg-primary/5" : "border-border hover:border-foreground/40"}`}
              >
                <input
                  type="radio"
                  name="seller-type"
                  checked={draft.sellerType === value}
                  onChange={() => setDraft((current) => ({ ...current, sellerType: value }))}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField
          label="Full legal name"
          value={fullName}
          autoComplete="name"
          onChange={(value) => setPersonal("full_legal_name", value)}
        />
        <TextField
          label="Country"
          value={draft.country}
          autoComplete="country-name"
          onChange={(value) => {
            setDraft((current) => ({
              ...current,
              country: value,
              personalDetails: { ...current.personalDetails, country: value },
            }));
          }}
        />
        <TextField
          label="Residential / physical address"
          value={textValue(draft.personalDetails, "address_line_1")}
          onChange={(value) => setPersonal("address_line_1", value)}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="City"
            value={textValue(draft.personalDetails, "city")}
            onChange={(value) => setPersonal("city", value)}
          />
          <TextField
            label="Region / province"
            value={textValue(draft.personalDetails, "region")}
            onChange={(value) => setPersonal("region", value)}
          />
          <TextField
            label="Postal code"
            value={textValue(draft.personalDetails, "postal_code")}
            onChange={(value) => setPersonal("postal_code", value)}
          />
        </div>
        <DynamicFields
          section="personal"
          requirements={requirements}
          values={draft.personalDetails}
          onChange={setPersonal}
          exclude={[
            "full_legal_name",
            "country",
            "address_line_1",
            "city",
            "region",
            "postal_code",
            "phone",
            "email",
          ]}
        />
        <div className="border-l-2 border-primary/50 px-4 py-3 text-xs leading-5 text-muted-foreground">
          We only request identity details needed for seller verification. Requirements can vary by
          seller type and country.
        </div>
      </div>
    );

  if (step === 2)
    return draft.sellerType === "individual" ? (
      <div className="space-y-5">
        <div className="border border-border p-5 text-sm leading-6 text-muted-foreground">
          Individual sellers do not need company registration or VAT details.
        </div>
        <DynamicFields
          section="business"
          requirements={requirements}
          values={draft.businessDetails}
          onChange={setBusiness}
        />
      </div>
    ) : (
      <div className="space-y-5">
        <TextField
          label="Legal business name"
          value={textValue(draft.businessDetails, "legal_business_name")}
          onChange={(value) => setBusiness("legal_business_name", value)}
        />
        <TextField
          label="Trading name (if different)"
          value={textValue(draft.businessDetails, "trading_name")}
          onChange={(value) => setBusiness("trading_name", value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Registration number (if registered)"
            value={textValue(draft.businessDetails, "registration_number")}
            onChange={(value) => setBusiness("registration_number", value)}
          />
          <TextField
            label="Country of registration"
            value={textValue(draft.businessDetails, "registration_country")}
            onChange={(value) => setBusiness("registration_country", value)}
          />
        </div>
        <label className="flex min-h-12 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.businessDetails.vat_registered === true}
            onChange={(event) => setBusiness("vat_registered", event.target.checked)}
          />
          Registered for VAT
        </label>
        {draft.businessDetails.vat_registered === true && (
          <TextField
            label="VAT number"
            value={textValue(draft.businessDetails, "vat_number")}
            onChange={(value) => setBusiness("vat_number", value)}
          />
        )}
        <TextField
          label="Business address"
          value={textValue(draft.businessDetails, "business_address")}
          onChange={(value) => setBusiness("business_address", value)}
        />
        <TextField
          label="Authorized representative"
          value={textValue(draft.businessDetails, "authorized_representative")}
          onChange={(value) => setBusiness("authorized_representative", value)}
        />
        <DynamicFields
          section="business"
          requirements={requirements}
          values={draft.businessDetails}
          onChange={setBusiness}
          exclude={[
            "legal_business_name",
            "trading_name",
            "registration_number",
            "registration_country",
            "vat_registered",
            "vat_number",
            "business_address",
            "authorized_representative",
          ]}
        />
      </div>
    );

  if (step === 3)
    return (
      <div className="space-y-5">
        <SummaryRow
          label="Account email"
          value={user.email}
          detail={
            user.emailVerified
              ? "Verified through Supabase Auth"
              : "A confirmation is required before final submission"
          }
        />
        <TextField
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          value={textValue(draft.personalDetails, "phone")}
          onChange={(value) => setPersonal("phone", value)}
        />
        <TextField
          label="Seller support email (optional)"
          type="email"
          value={textValue(draft.storeDetails, "support_email")}
          onChange={(value) => setStore("support_email", value)}
        />
        <TextField
          label="Seller support phone (optional)"
          type="tel"
          autoComplete="tel"
          value={textValue(draft.storeDetails, "support_phone")}
          onChange={(value) => setStore("support_phone", value)}
        />
        <DynamicFields
          section="personal"
          requirements={requirements}
          values={draft.personalDetails}
          onChange={setPersonal}
          exclude={[
            "full_legal_name",
            "country",
            "address_line_1",
            "city",
            "region",
            "postal_code",
            "phone",
            "email",
          ]}
        />
        <DynamicFields
          section="store"
          requirements={requirements}
          values={draft.storeDetails}
          onChange={setStore}
          exclude={[
            "store_name",
            "store_description",
            "categories",
            "logo_url",
            "banner_url",
            "shipping_information",
            "return_information",
            "support_email",
            "support_phone",
          ]}
        />
        <div className="border border-border p-4 text-xs leading-5 text-muted-foreground">
          Phone verification is not configured yet. Your number will be saved as unverified; no
          verification will be implied.
        </div>
      </div>
    );

  if (step === 4) {
    const categories = Array.isArray(draft.storeDetails.categories)
      ? draft.storeDetails.categories.join(", ")
      : textValue(draft.storeDetails, "categories");
    return (
      <div className="grid gap-7 lg:grid-cols-[1fr_280px]">
        <div className="space-y-5">
          <TextField
            label="Store name"
            value={textValue(draft.storeDetails, "store_name")}
            onChange={(value) => setStore("store_name", value)}
          />
          <TextField
            label="Store description"
            multiline
            value={textValue(draft.storeDetails, "store_description")}
            onChange={(value) => setStore("store_description", value)}
          />
          <TextField
            label="Product categories (comma separated)"
            value={categories}
            onChange={(value) =>
              setStore(
                "categories",
                value
                  .split(",")
                  .map((part) => part.trim())
                  .filter(Boolean),
              )
            }
          />
          <TextField
            label="Store logo URL (HTTPS)"
            type="url"
            value={textValue(draft.storeDetails, "logo_url")}
            onChange={(value) => setStore("logo_url", value)}
          />
          <TextField
            label="Store banner URL (HTTPS)"
            type="url"
            value={textValue(draft.storeDetails, "banner_url")}
            onChange={(value) => setStore("banner_url", value)}
          />
          <TextField
            label="Shipping / fulfillment information"
            multiline
            value={textValue(draft.storeDetails, "shipping_information")}
            onChange={(value) => setStore("shipping_information", value)}
          />
          <TextField
            label="Returns information"
            multiline
            value={textValue(draft.storeDetails, "return_information")}
            onChange={(value) => setStore("return_information", value)}
          />
        </div>
        <aside className="self-start border border-border bg-card">
          {url(textValue(draft.storeDetails, "banner_url")) ? (
            <img
              src={url(textValue(draft.storeDetails, "banner_url"))}
              alt="Store banner preview"
              className="aspect-[2/1] w-full object-cover"
            />
          ) : (
            <div className="grid aspect-[2/1] place-items-center bg-secondary text-xs text-muted-foreground">
              Store banner preview
            </div>
          )}
          <div className="p-4">
            <p className="eyebrow mb-3">Your store preview</p>
            <div className="mb-3 flex items-center gap-3">
              {url(textValue(draft.storeDetails, "logo_url")) ? (
                <img
                  src={url(textValue(draft.storeDetails, "logo_url"))}
                  alt="Store logo preview"
                  className="h-12 w-12 border border-border object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 place-items-center border border-border">
                  <Store className="h-4 w-4 text-muted-foreground" />
                </span>
              )}
              <h3 className="font-display text-2xl">
                {textValue(draft.storeDetails, "store_name") || "Store name"}
              </h3>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {textValue(draft.storeDetails, "store_description") ||
                "Your store description will appear here."}
            </p>
            <p className="mt-3 text-xs">
              {Array.isArray(draft.storeDetails.categories)
                ? draft.storeDetails.categories.join(" · ")
                : "Product categories"}
            </p>
            <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
              Shipping:{" "}
              {textValue(draft.storeDetails, "shipping_information") ||
                "Add fulfillment information"}
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Returns:{" "}
              {textValue(draft.storeDetails, "return_information") || "Add returns information"}
            </p>
          </div>
        </aside>
      </div>
    );
  }

  if (step === 5)
    return (
      <div className="space-y-5">
        {payoutSaved && (
          <p className="border-l-2 border-primary bg-primary/5 px-4 py-3 text-sm">
            Payout details are encrypted with a Supabase Vault-managed key and hidden from this
            browser session. Re-enter them only if you need to replace them.
          </p>
        )}
        <div className="border border-border p-4 text-xs leading-5 text-muted-foreground">
          Payout details are encrypted before they are stored. They are never included in your
          application draft, public store profile, or analytics.
        </div>
        <TextField
          label="Account holder name"
          autoComplete="name"
          value={payout.accountHolderName}
          onChange={(value) => setPayout((current) => ({ ...current, accountHolderName: value }))}
        />
        <TextField
          label="Bank name"
          value={payout.bankName}
          onChange={(value) => setPayout((current) => ({ ...current, bankName: value }))}
        />
        <TextField
          label="Account number"
          type="password"
          autoComplete="off"
          value={payout.accountNumber}
          onChange={(value) => setPayout((current) => ({ ...current, accountNumber: value }))}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Account type (optional)"
            value={payout.accountType}
            onChange={(value) => setPayout((current) => ({ ...current, accountType: value }))}
          />
          <TextField
            label="Branch code (optional)"
            value={payout.branchCode}
            onChange={(value) => setPayout((current) => ({ ...current, branchCode: value }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Country"
            value={payout.country}
            onChange={(value) => setPayout((current) => ({ ...current, country: value }))}
          />
          <TextField
            label="Currency"
            value={payout.currency}
            onChange={(value) =>
              setPayout((current) => ({ ...current, currency: value.toUpperCase() }))
            }
          />
        </div>
        <DynamicFields
          section="payout"
          requirements={requirements}
          values={payout}
          onChange={(key, value) => setPayout((current) => ({ ...current, [key]: value }))}
          exclude={[
            "account_holder_name",
            "bank_name",
            "account_number",
            "account_type",
            "branch_code",
            "country",
            "currency",
          ]}
        />
      </div>
    );

  if (step === 6)
    return (
      <div className="space-y-5">
        <p className="text-sm leading-6 text-muted-foreground">
          Document requirements vary by seller type and country. Uploaded files are stored in the
          private seller-documents bucket.
        </p>
        <label className="block">
          <span className="eyebrow mb-2 block">Document type</span>
          <select
            value={uploadType}
            onChange={(event) => setUploadType(event.target.value)}
            className="min-h-12 w-full border-b border-border bg-background px-1 text-sm outline-none focus:border-primary"
          >
            <option value="">Choose document type</option>
            {requirements.documents.map((requirement) => (
              <option key={requirement.id} value={requirement.document_type}>
                {requirement.document_type.replaceAll("_", " ")}
                {requirement.is_required ? " · required" : ""}
              </option>
            ))}
            <option value="identity_document">Identity document</option>
            <option value="proof_of_address">Proof of address</option>
            <option value="business_registration">Business registration</option>
            <option value="tax_document">Tax / VAT document</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-border px-4 text-sm hover:bg-secondary">
          {uploadingDocument ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          {uploadingDocument ? "Uploading securely..." : "Choose a document"}
          <input
            className="sr-only"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={uploadDocument}
            disabled={uploadingDocument || !uploadType}
          />
        </label>
        <div className="divide-y divide-border border-y border-border">
          {documents.length ? (
            documents.map((document) => (
              <div
                key={document.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <span>
                  {document.file_name}
                  <span className="ml-2 text-xs text-muted-foreground">v{document.version}</span>
                </span>
                <span className="text-xs capitalize text-muted-foreground">
                  {document.status.replaceAll("_", " ")}
                </span>
              </div>
            ))
          ) : (
            <p className="py-4 text-sm text-muted-foreground">No documents uploaded.</p>
          )}
        </div>
        {requiredDocuments.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No documents are currently required for this seller type and country. Optional
            verification documents can still be uploaded.
          </p>
        )}
      </div>
    );

  if (step === 7)
    return (
      <div className="space-y-3">
        {requirements.agreements.map((agreement) => (
          <label
            key={agreement.id}
            className="flex items-start gap-3 border border-border p-4 text-sm leading-5"
          >
            <input
              type="checkbox"
              checked={acceptedAgreements.includes(agreement.id)}
              onChange={(event) => {
                if (event.target.checked) void acceptAgreement(agreement.id, true);
              }}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>
              <span className="font-medium">{agreement.title}</span>
              <span className="ml-2 text-xs text-muted-foreground">
                v{agreement.version}
                {agreement.is_required ? " · required" : " · optional"}
              </span>
              <br />
              <Link
                to={agreement.content_url}
                className="text-xs text-primary underline underline-offset-4"
              >
                Read agreement
              </Link>
            </span>
          </label>
        ))}
        <p className="border-l-2 border-primary/50 px-4 py-3 text-xs leading-5 text-muted-foreground">
          Each acceptance is recorded with its agreement version, timestamp, and authenticated user.
          New versions require a new acceptance.
        </p>
      </div>
    );

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-muted-foreground">
        Review each section. Use Edit to return to that step before submission.
      </p>
      <ReviewSection title="Account" step={0} setStep={setStep}>
        <SummaryRow label="Name" value={fullName || `${user.firstName} ${user.lastName}`} />
        <SummaryRow
          label="Email"
          value={user.email}
          detail={user.emailVerified ? "Verified" : "Not verified"}
        />
      </ReviewSection>
      <ReviewSection title="Personal & contact" step={1} setStep={setStep}>
        <SummaryRow label="Seller type" value={draft.sellerType.replaceAll("_", " ")} />
        <SummaryRow label="Legal name" value={fullName} />
        <SummaryRow label="Country" value={draft.country} />
        <SummaryRow label="Address" value={textValue(draft.personalDetails, "address_line_1")} />
        <SummaryRow
          label="Phone"
          value={textValue(draft.personalDetails, "phone") || "Not provided"}
          detail="Phone verification is not configured."
        />
      </ReviewSection>
      <ReviewSection title="Business" step={2} setStep={setStep}>
        <SummaryRow
          label="Legal business name"
          value={textValue(draft.businessDetails, "legal_business_name") || "Not applicable"}
        />
        <SummaryRow
          label="Registration number"
          value={textValue(draft.businessDetails, "registration_number") || "Not provided"}
        />
        <SummaryRow
          label="VAT registered"
          value={draft.businessDetails.vat_registered === true ? "Yes" : "No / not provided"}
        />
      </ReviewSection>
      <ReviewSection title="Store" step={4} setStep={setStep}>
        <SummaryRow label="Store name" value={textValue(draft.storeDetails, "store_name")} />
        <SummaryRow
          label="Description"
          value={textValue(draft.storeDetails, "store_description")}
        />
        <SummaryRow
          label="Categories"
          value={
            Array.isArray(draft.storeDetails.categories)
              ? draft.storeDetails.categories.join(", ")
              : "Not provided"
          }
        />
        <SummaryRow
          label="Shipping / returns"
          value={`${textValue(draft.storeDetails, "shipping_information") || "Not provided"} / ${textValue(draft.storeDetails, "return_information") || "Not provided"}`}
        />
      </ReviewSection>
      <ReviewSection title="Payout" step={5} setStep={setStep}>
        <SummaryRow
          label="Payout details"
          value={payoutSaved ? "Saved securely · account details hidden" : "Not saved"}
        />
      </ReviewSection>
      <ReviewSection title="Documents" step={6} setStep={setStep}>
        <SummaryRow
          label="Uploaded"
          value={`${documents.length} document${documents.length === 1 ? "" : "s"}`}
          detail={`${requiredDocuments.length} configured requirement${requiredDocuments.length === 1 ? "" : "s"}`}
        />
      </ReviewSection>
      <ReviewSection title="Agreements" step={7} setStep={setStep}>
        <SummaryRow
          label="Accepted"
          value={`${acceptedAgreements.length} of ${requiredAgreements.length} required`}
        />
      </ReviewSection>
    </div>
  );
}

function Header() {
  return (
    <header className="flex h-16 items-center border-b border-border px-5 sm:px-8">
      <Link to="/" aria-label="FrashionCart home">
        <Wordmark />
      </Link>
    </header>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      {multiline ? (
        <textarea
          rows={3}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full resize-y border-b border-border bg-transparent px-1 py-3 text-base outline-none transition-colors focus:border-primary"
        />
      ) : (
        <input
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-12 w-full border-b border-border bg-transparent px-1 py-3 text-base outline-none transition-colors focus:border-primary"
        />
      )}
    </label>
  );
}

function SummaryRow({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[170px_1fr] sm:gap-4">
      <dt className="eyebrow">{label}</dt>
      <dd className="text-sm">
        {value || "Not provided"}
        {detail && <span className="ml-2 text-xs text-muted-foreground">{detail}</span>}
      </dd>
    </div>
  );
}

function ReviewSection({
  title,
  step,
  setStep,
  children,
}: {
  title: string;
  step: number;
  setStep: (step: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border px-4 py-2">
      <div className="flex items-center justify-between gap-3 border-b border-border py-3">
        <h3 className="font-medium">{title}</h3>
        <button
          type="button"
          onClick={() => setStep(step)}
          className="min-h-10 px-2 text-xs text-primary underline underline-offset-4"
        >
          Edit
        </button>
      </div>
      <dl className="divide-y divide-border">{children}</dl>
    </section>
  );
}

function stepDescription(step: number) {
  return (
    [
      "Confirm the FrashionCart account that will own this seller application.",
      "Tell us who is applying. Required identity details depend on seller type and country.",
      "Business fields are shown only where relevant. Registration and VAT details are conditional.",
      "Confirm how FrashionCart can contact you. Phone verification is not currently configured.",
      "Choose what customers will see on your store page.",
      "Payout details are saved separately and are never included in your public profile.",
      "Upload documents required for your seller type and country.",
      "Review and explicitly accept each active agreement version.",
      "Review your application before submitting it for administrator review.",
    ][step] ?? ""
  );
}

function DynamicFields({
  section,
  requirements,
  values,
  onChange,
  exclude = [],
}: {
  section: "personal" | "business" | "store" | "payout";
  requirements: Awaited<ReturnType<typeof loadSellerRequirements>>;
  values: Record<string, unknown>;
  onChange: (key: string, value: string) => void;
  exclude?: string[];
}) {
  const rows = requirements.fields.filter(
    (item) => item.section === section && !exclude.includes(item.field_key),
  );
  return (
    <>
      {rows.map((item) => (
        <TextField
          key={item.id}
          label={`${item.field_key.replaceAll("_", " ")}${item.is_required ? " · required" : " · optional"}`}
          value={
            typeof values[item.field_key] === "string" ? (values[item.field_key] as string) : ""
          }
          onChange={(value) => onChange(item.field_key, value)}
        />
      ))}
    </>
  );
}
