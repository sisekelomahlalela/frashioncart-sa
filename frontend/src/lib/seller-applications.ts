import {
  fetchRemoteSellerApplications,
  upsertRemoteSellerApplication,
  updateRemoteSellerApplicationStatus,
} from "./supabase/service";

export type SellerType = "individual" | "sole_proprietor" | "company" | "other";
export type SellerApplicationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "action_required"
  | "approved"
  | "rejected"
  | "suspended";
export type SellerApplicationDocumentStatus =
  "uploaded" | "under_review" | "verified" | "rejected" | "replacement_required";

export type SellerApplication = {
  id: string;
  application_number: string;
  profile_id: string;
  status: SellerApplicationStatus;
  seller_type: SellerType;
  country: string;
  personal_details: Record<string, string>;
  business_details: Record<string, string | boolean>;
  store_details: Record<string, string | string[]>;
  action_required_reason: string | null;
  rejection_reason: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SellerDocument = {
  id: string;
  application_id: string;
  document_type: string;
  file_name: string;
  version: number;
  status: SellerApplicationDocumentStatus;
  created_at: string;
};

export type SellerFieldRequirement = {
  id: string;
  section: "personal" | "business" | "store" | "payout";
  field_key: string;
  is_required: boolean;
};

export type SellerDocumentRequirement = {
  id: string;
  document_type: string;
  title: string;
  is_required: boolean;
};

export type SellerAgreement = {
  id: string;
  title: string;
  version: string;
  is_required: boolean;
  content_url: string;
};

export type SellerApplicationDraft = {
  applicationId: string | null;
  sellerType: SellerType;
  country: string;
  personalDetails: Record<string, string>;
  businessDetails: Record<string, string | boolean>;
  storeDetails: Record<string, string | string[]>;
};

export type AdminSellerApplication = Pick<
  SellerApplication,
  | "id"
  | "application_number"
  | "profile_id"
  | "status"
  | "seller_type"
  | "country"
  | "store_details"
  | "action_required_reason"
  | "rejection_reason"
  | "created_at"
  | "updated_at"
  | "submitted_at"
> & {
  personal_details?: Record<string, any>;
  business_details?: Record<string, any>;
  documents?: SellerDocument[];
  applicantName: string;
  applicantEmail: string;
};

type LocalApplication = SellerApplication & {
  payoutSaved: boolean;
  documents: SellerDocument[];
  acceptedAgreements: string[];
};

const STORAGE_KEY = "frashioncart.local.seller-applications";
const DOCUMENT_LIMIT = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function getProfileId() {
  try {
    const user = JSON.parse(localStorage.getItem("frashioncart.local.user") || "null") as {
      id?: string;
    } | null;
    return user?.id ?? null;
  } catch (error) {
    console.error("Could not read the local profile for seller onboarding", error);
    return null;
  }
}

function readApplications(): Record<string, LocalApplication> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<
      string,
      LocalApplication
    >;
  } catch (error) {
    console.error("Could not read local seller applications", error);
    return {};
  }
}

function saveApplications(applications: Record<string, LocalApplication>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
  } catch (error) {
    console.error("Could not save local seller applications", error);
  }
}

function saveLocalDocument(id: string, file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("frashioncart-local-files", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("seller-documents");
    };
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open local document storage."));
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("seller-documents", "readwrite");
      transaction.objectStore("seller-documents").put(file, id);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error ?? new Error("Could not save the document in this browser."));
      };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error ?? new Error("Local document storage was interrupted."));
      };
    };
  });
}

export function getLocalDocumentFile(id: string): Promise<File | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open("frashioncart-local-files", 1);
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("seller-documents")) {
          database.close();
          return resolve(null);
        }
        const transaction = database.transaction("seller-documents", "readonly");
        const store = transaction.objectStore("seller-documents");
        const getReq = store.get(id);
        getReq.onsuccess = () => {
          database.close();
          resolve(getReq.result || null);
        };
        getReq.onerror = () => {
          database.close();
          resolve(null);
        };
      };
    } catch {
      resolve(null);
    }
  });
}

function getCurrentApplication() {
  const profileId = getProfileId();
  if (!profileId) throw new Error("Please sign in before starting a seller application.");
  const applications = readApplications();
  return { profileId, applications, application: applications[profileId] ?? null };
}

function getOptionalAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem("frashioncart.session_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function loadMySellerApplication(profileId: string) {
  if (typeof window !== "undefined" && typeof fetch === "function") {
    try {
      const resp = await fetch("/api/seller-applications", {
        headers: { Accept: "application/json", ...getOptionalAuthHeaders() },
      });
      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          applications?: Array<Record<string, any>>;
        };
        if (data.ok && Array.isArray(data.applications)) {
          const apps = readApplications();
          const match = data.applications.find((a) => a.userId === profileId) || data.applications[0];
          if (!match) {
            if (apps[profileId]) {
              delete apps[profileId];
              saveApplications(apps);
            }
            return null;
          }
          const synced: LocalApplication = {
            id: match.id,
            application_number: match.applicationNumber,
            profile_id: match.userId,
            status: match.status,
            seller_type: match.sellerType || "individual",
            country: match.country || "South Africa",
            personal_details: match.personalDetails || {},
            business_details: match.businessDetails || {},
            store_details: match.storeDetails || {},
            action_required_reason: match.actionRequiredReason ?? null,
            rejection_reason: match.rejectionReason ?? null,
            submitted_at: match.submittedAt ?? null,
            created_at: match.createdAt || new Date().toISOString(),
            updated_at: match.updatedAt || new Date().toISOString(),
            payoutSaved: apps[profileId]?.payoutSaved ?? true,
            documents: apps[profileId]?.documents ?? [],
            acceptedAgreements: apps[profileId]?.acceptedAgreements ?? [],
          };
          apps[profileId] = synced;
          saveApplications(apps);
          return synced;
        }
      }
    } catch {
      // Fallback to local storage in offline unit harness
    }
  }
  return getCurrentApplication().application;
}

export async function saveSellerDraft(draft: SellerApplicationDraft) {
  const { profileId, applications, application: previous } = getCurrentApplication();
  const now = new Date().toISOString();
  const id = draft.applicationId ?? previous?.id ?? crypto.randomUUID();
  const application: LocalApplication = {
    id,
    application_number: previous?.application_number ?? `LOCAL-${id.slice(0, 8).toUpperCase()}`,
    profile_id: profileId,
    status: previous?.status === "action_required" ? "draft" : (previous?.status ?? "draft"),
    seller_type: draft.sellerType,
    country: draft.country,
    personal_details: draft.personalDetails || {},
    business_details: draft.businessDetails || {},
    store_details: draft.storeDetails || {},
    action_required_reason: previous?.action_required_reason ?? null,
    rejection_reason: previous?.rejection_reason ?? null,
    submitted_at: previous?.submitted_at ?? null,
    created_at: previous?.created_at ?? now,
    updated_at: now,
    payoutSaved: previous?.payoutSaved ?? false,
    documents: previous?.documents ?? [],
    acceptedAgreements: previous?.acceptedAgreements ?? [],
  };
  applications[profileId] = application;
  saveApplications(applications);

  // Sync draft to authoritative server API & Supabase if configured
  if (typeof window !== "undefined" && typeof fetch === "function") {
    try {
      await fetch("/api/seller-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getOptionalAuthHeaders() },
        body: JSON.stringify({
          id: application.id,
          applicationNumber: application.application_number,
          sellerType: application.seller_type,
          country: application.country,
          status: "draft",
          personalDetails: application.personal_details,
          businessDetails: application.business_details,
          storeDetails: application.store_details,
        }),
      });
    } catch {
      // Ignore offline unit harness errors
    }
  }
  void upsertRemoteSellerApplication(application);

  return id;
}

export async function saveSellerPayout(
  applicationId: string,
  _payout: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    accountType: string;
    branchCode: string;
    country: string;
    currency: string;
  },
) {
  const { profileId, applications, application } = getCurrentApplication();
  if (!application || application.id !== applicationId) throw new Error("Application not found.");
  applications[profileId] = {
    ...application,
    payoutSaved: true,
    updated_at: new Date().toISOString(),
  };
  saveApplications(applications);
}

export async function hasSavedPayout(applicationId: string) {
  const application = getCurrentApplication().application;
  return application?.id === applicationId && application.payoutSaved;
}

export async function loadSellerRequirements(_sellerType: SellerType, _country: string) {
  return {
    fields: [] as SellerFieldRequirement[],
    documents: [] as SellerDocumentRequirement[],
    agreements: [
      {
        id: "merchant_terms",
        title: "FrashionCart Marketplace Merchant Terms",
        version: "1.2",
        is_required: true,
        content_url: "/terms",
      },
      {
        id: "privacy_and_popia",
        title: "Seller Data Protection & POPIA Commitment",
        version: "1.0",
        is_required: true,
        content_url: "/privacy",
      },
    ] as SellerAgreement[],
  };
}

export async function loadSellerDocuments(applicationId: string) {
  const application = getCurrentApplication().application;
  return application?.id === applicationId ? application.documents : [];
}

export async function getAcceptedSellerAgreements(applicationId: string) {
  const application = getCurrentApplication().application;
  return application?.id === applicationId ? application.acceptedAgreements : [];
}

export async function uploadSellerDocument(
  applicationId: string,
  _profileId: string,
  documentType: string,
  file: File,
) {
  if (file.size > DOCUMENT_LIMIT) throw new Error("Documents must be 10 MB or smaller.");
  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    throw new Error("Upload a PDF, JPEG, or PNG document.");
  }
  const { profileId, applications, application } = getCurrentApplication();
  if (!application || application.id !== applicationId) throw new Error("Application not found.");
  const documentId = crypto.randomUUID();
  await saveLocalDocument(documentId, file);
  const document: SellerDocument = {
    id: documentId,
    application_id: applicationId,
    document_type: documentType,
    file_name: file.name,
    version: 1,
    status: "uploaded",
    created_at: new Date().toISOString(),
  };
  applications[profileId] = {
    ...application,
    documents: [document, ...application.documents],
    updated_at: new Date().toISOString(),
  };
  saveApplications(applications);
  return document;
}

export async function acceptSellerAgreement(applicationId: string, agreementVersionId: string) {
  const { profileId, applications, application } = getCurrentApplication();
  if (!application || application.id !== applicationId) throw new Error("Application not found.");
  applications[profileId] = {
    ...application,
    acceptedAgreements: [...new Set([...application.acceptedAgreements, agreementVersionId])],
    updated_at: new Date().toISOString(),
  };
  saveApplications(applications);
}

export async function submitSellerApplication(applicationId: string) {
  const { profileId, applications, application } = getCurrentApplication();
  if (!application || application.id !== applicationId) throw new Error("Application not found.");
  const now = new Date().toISOString();
  const updated: LocalApplication = {
    ...application,
    status: "submitted",
    submitted_at: now,
    updated_at: now,
  };
  applications[profileId] = updated;
  saveApplications(applications);

  // Sync submitted dossier to authoritative server API & Supabase cloud
  if (typeof window !== "undefined" && typeof fetch === "function") {
    try {
      const resp = await fetch("/api/seller-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getOptionalAuthHeaders() },
        body: JSON.stringify({
          id: updated.id,
          applicationNumber: updated.application_number,
          sellerType: updated.seller_type,
          country: updated.country,
          status: "submitted",
          personalDetails: updated.personal_details,
          businessDetails: updated.business_details,
          storeDetails: updated.store_details,
        }),
      });
      if (resp.status >= 400) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || "Could not submit seller application.");
      }
    } catch (err) {
      if (import.meta.env.PROD && err instanceof Error) {
        throw err;
      }
    }
  }
  void upsertRemoteSellerApplication(updated);

  // Dispatch events for live updates across components / tabs
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("frashioncart.seller-application-submitted", { detail: updated }),
    );
    window.dispatchEvent(new Event("storage"));
  }
}

export async function listLocalSellerApplications(): Promise<AdminSellerApplication[]> {
  const localMap = readApplications();

  // Sync remote applications from Supabase if configured
  try {
    const remoteApps = await fetchRemoteSellerApplications();
    if (remoteApps && remoteApps.length > 0) {
      for (const remote of remoteApps) {
        const currentLocal = localMap[remote.profile_id];
        if (!currentLocal || new Date(remote.updated_at) >= new Date(currentLocal.updated_at)) {
          localMap[remote.profile_id] = {
            id: remote.id,
            application_number: remote.application_number,
            profile_id: remote.profile_id,
            status: remote.status,
            seller_type: remote.seller_type,
            country: remote.country,
            personal_details: (remote.personal_details as Record<string, string>) || {},
            business_details: (remote.business_details as Record<string, string | boolean>) || {},
            store_details: (remote.store_details as Record<string, string | string[]>) || {},
            action_required_reason: remote.action_required_reason,
            rejection_reason: remote.rejection_reason,
            submitted_at: remote.submitted_at,
            created_at: remote.created_at,
            updated_at: remote.updated_at,
            payoutSaved: true,
            documents: currentLocal?.documents || [],
            acceptedAgreements: currentLocal?.acceptedAgreements || [],
          };
        }
      }
      saveApplications(localMap);
    }
  } catch (err) {
    console.warn("Could not sync remote seller applications", err);
  }

  const applications = Object.values(localMap).sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || ""),
  );

  return applications.map((application) => {
    const personal = application.personal_details || {};
    const store = application.store_details || {};
    const business = application.business_details || {};
    return {
      id: application.id,
      application_number: application.application_number,
      profile_id: application.profile_id,
      status: application.status,
      seller_type: application.seller_type,
      country: application.country,
      personal_details: personal,
      business_details: business,
      store_details: store,
      documents: application.documents || [],
      action_required_reason: application.action_required_reason,
      rejection_reason: application.rejection_reason,
      created_at: application.created_at,
      updated_at: application.updated_at,
      submitted_at: application.submitted_at,
      applicantName:
        personal.full_legal_name ||
        (store.brand_name as string) ||
        (store.store_name as string) ||
        "Marketplace Applicant",
      applicantEmail: personal.email || "",
    };
  });
}

export async function updateLocalSellerApplication(
  applicationId: string,
  status: "action_required" | "approved" | "rejected",
  reason = "",
) {
  const applications = readApplications();
  const entry = Object.entries(applications).find(
    ([, application]) => application.id === applicationId,
  );
  if (entry) {
    const [profileId, application] = entry;
    applications[profileId] = {
      ...application,
      status,
      action_required_reason: status === "action_required" ? reason : null,
      rejection_reason: status === "rejected" ? reason : null,
      updated_at: new Date().toISOString(),
    };
    saveApplications(applications);
  }

  // Also sync status update to Supabase
  void updateRemoteSellerApplicationStatus(applicationId, status, reason);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("frashioncart.seller-application-updated", {
        detail: { applicationId, status, reason },
      }),
    );
    window.dispatchEvent(new Event("storage"));
  }
}

export function sellerApplicationStatusLabel(status: SellerApplicationStatus) {
  return status.replaceAll("_", " ");
}

export function sellerDocumentStatusLabel(status: SellerApplicationDocumentStatus) {
  return status.replaceAll("_", " ");
}
