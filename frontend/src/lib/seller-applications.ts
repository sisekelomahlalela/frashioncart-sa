/**
 * Seller Application API client.
 *
 * All write/read operations go through server-side API routes that
 * verify the Firebase ID token and use the service-role Supabase
 * client. This avoids the auth.uid() = null problem that occurs when
 * the browser queries Supabase directly without a Supabase Auth session.
 */

import { getAuth } from "firebase/auth";
import { getSupabaseClient } from "@/lib/supabase/client";
import type {
  Database,
  SellerApplicationDocumentStatus,
  SellerApplicationStatus,
  SellerType,
} from "@shared/types/database.types";

export type SellerApplication = Database["public"]["Tables"]["seller_applications"]["Row"];
export type SellerDocument = Database["public"]["Tables"]["seller_application_documents"]["Row"];
export type SellerAgreement = Database["public"]["Tables"]["seller_agreement_versions"]["Row"];
export type SellerFieldRequirement =
  Database["public"]["Tables"]["seller_onboarding_field_requirements"]["Row"];
export type SellerDocumentRequirement =
  Database["public"]["Tables"]["seller_document_requirements"]["Row"];

export type AdminSellerApplication = Pick<
  SellerApplication,
  | "id"
  | "application_number"
  | "profile_id"
  | "status"
  | "seller_type"
  | "country"
  | "store_details"
  | "created_at"
  | "updated_at"
  | "submitted_at"
> & {
  applicantName: string;
  applicantEmail: string;
  storeName: string;
};

export type SellerApplicationDraft = {
  applicationId: string | null;
  sellerType: SellerType;
  country: string;
  personalDetails: Record<string, string>;
  businessDetails: Record<string, string | boolean>;
  storeDetails: Record<string, string | string[]>;
};

const DOCUMENT_LIMIT = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

/** Get the current Firebase ID token for authenticating server API calls. */
async function getFirebaseToken(): Promise<string> {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");
  return user.getIdToken();
}

/** Make an authenticated request to a server API endpoint. */
async function apiRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const token = await getFirebaseToken();
  return fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
}

async function apiGet(path: string): Promise<any> {
  const res = await apiRequest(path);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `Request failed: ${res.status}`);
  return body;
}

async function apiPost(path: string, data: unknown): Promise<any> {
  const res = await apiRequest(path, { method: "POST", body: JSON.stringify(data) });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `Request failed: ${res.status}`);
  return body;
}

// ─── Seller application functions ──────────────────────────────────────────

export async function loadMySellerApplication(_profileId: string) {
  // profileId arg kept for API compatibility; server resolves from token
  return apiGet("/api/seller/application") as Promise<SellerApplication | null>;
}

export async function saveSellerDraft(draft: SellerApplicationDraft) {
  const result = await apiPost("/api/seller/application/draft", {
    applicationId: draft.applicationId,
    sellerType: draft.sellerType,
    country: draft.country,
    personalDetails: draft.personalDetails,
    businessDetails: draft.businessDetails,
    storeDetails: draft.storeDetails,
  });
  return result.applicationId as string;
}

export async function saveSellerPayout(
  applicationId: string,
  payout: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    accountType: string;
    branchCode: string;
    country: string;
    currency: string;
  },
) {
  await apiPost("/api/seller/application/payout", { applicationId, ...payout });
}

export async function hasSavedPayout(applicationId: string) {
  const result = await apiGet(
    `/api/seller/application/payout/check?applicationId=${encodeURIComponent(applicationId)}`,
  );
  return result.hasPayout as boolean;
}

export async function loadSellerRequirements(sellerType: SellerType, country: string) {
  const params = new URLSearchParams({ sellerType, country });
  return apiGet(`/api/seller/requirements?${params}`) as Promise<{
    fields: SellerFieldRequirement[];
    documents: SellerDocumentRequirement[];
    agreements: SellerAgreement[];
  }>;
}

export async function loadSellerDocuments(applicationId: string) {
  const params = new URLSearchParams({ applicationId });
  return apiGet(`/api/seller/application/documents?${params}`) as Promise<SellerDocument[]>;
}

export async function uploadSellerDocument(
  applicationId: string,
  profileId: string,
  documentType: string,
  file: File,
) {
  if (file.size > DOCUMENT_LIMIT) throw new Error("Documents must be 10 MB or smaller.");
  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    throw new Error("Upload a PDF, JPEG, or PNG document.");
  }

  // For uploads we use the service-role path via a multipart form request
  const token = await getFirebaseToken();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("applicationId", applicationId);
  formData.append("documentType", documentType);

  const res = await fetch("/api/seller/application/documents/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as any).error || "Upload failed");
  return body as SellerDocument;
}

export async function acceptSellerAgreement(applicationId: string, agreementVersionId: string) {
  await apiPost("/api/seller/application/agreement", { applicationId, agreementVersionId });
}

export async function submitSellerApplication(applicationId: string) {
  await apiPost("/api/seller/application/submit", { applicationId });
}

// ─── Admin-only functions — these still need Supabase admin access ──────────
// Admin users have their profileId resolved server-side; for now these use
// the service-role anon key (admin pages will fail until admin JWT is wired).

export async function reviewSellerApplication(
  applicationId: string,
  action: "start_review" | "request_changes" | "reject" | "approve" | "suspend" | "reactivate",
  reason = "",
) {
  const { error } = await getSupabaseClient().rpc("review_seller_application", {
    p_application_id: applicationId,
    p_action: action,
    p_reason: reason || null,
  });
  if (error) throw error;
}

export async function addSellerApplicationNote(applicationId: string, note: string) {
  const { error } = await getSupabaseClient().rpc("add_seller_application_note", {
    p_application_id: applicationId,
    p_note: note,
  });
  if (error) throw error;
}

export async function listAdminSellerApplications(): Promise<AdminSellerApplication[]> {
  const supabase = getSupabaseClient();
  const { data: applications, error } = await supabase
    .from("seller_applications")
    .select(
      "id,application_number,profile_id,status,seller_type,country,store_details,created_at,updated_at,submitted_at",
    )
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const profileIds = Array.from(
    new Set((applications ?? []).map((application) => application.profile_id)),
  );
  const { data: profiles, error: profilesError } = profileIds.length
    ? await supabase.from("profiles").select("id,email,full_name").in("id", profileIds)
    : { data: [], error: null };
  if (profilesError) throw profilesError;
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return (applications ?? []).map((application) => {
    const profile = profileById.get(application.profile_id);
    return {
      ...application,
      applicantName: profile?.full_name ?? "Unknown applicant",
      applicantEmail: profile?.email ?? "",
      storeName:
        application.store_details &&
        typeof application.store_details === "object" &&
        !Array.isArray(application.store_details)
          ? String(application.store_details.store_name ?? "")
          : "",
    };
  });
}

export async function loadAdminSellerApplication(applicationId: string) {
  const supabase = getSupabaseClient();
  const [
    applicationResult,
    payoutResult,
    documentsResult,
    acceptancesResult,
    eventsResult,
    notesResult,
  ] = await Promise.all([
    supabase.from("seller_applications").select("*").eq("id", applicationId).single(),
    supabase.rpc("get_seller_application_payout_admin", { p_application_id: applicationId }),
    supabase
      .from("seller_application_documents")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("seller_agreement_acceptances")
      .select("*")
      .eq("application_id", applicationId)
      .order("accepted_at", { ascending: false }),
    supabase
      .from("seller_application_events")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("seller_application_internal_notes")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false }),
  ]);
  if (applicationResult.error) throw applicationResult.error;
  const { data: applicant, error: applicantError } = await supabase
    .from("profiles")
    .select("full_name,email")
    .eq("id", applicationResult.data.profile_id)
    .single();
  if (applicantError) throw applicantError;
  if (payoutResult.error) throw payoutResult.error;
  if (documentsResult.error) throw documentsResult.error;
  if (acceptancesResult.error) throw acceptancesResult.error;
  if (eventsResult.error) throw eventsResult.error;
  if (notesResult.error) throw notesResult.error;

  const agreementIds = Array.from(
    new Set((acceptancesResult.data ?? []).map((item) => item.agreement_version_id)),
  );
  const { data: agreements, error: agreementsError } = agreementIds.length
    ? await supabase.from("seller_agreement_versions").select("*").in("id", agreementIds)
    : { data: [], error: null };
  if (agreementsError) throw agreementsError;
  return {
    application: applicationResult.data,
    applicantName: applicant.full_name ?? "Unknown applicant",
    applicantEmail: applicant.email,
    payout: payoutResult.data,
    documents: documentsResult.data ?? [],
    acceptances: acceptancesResult.data ?? [],
    agreements: agreements ?? [],
    events: eventsResult.data ?? [],
    notes: notesResult.data ?? [],
  };
}

export async function reviewSellerDocument(
  documentId: string,
  status: SellerApplicationDocumentStatus,
  reason = "",
) {
  const { error } = await getSupabaseClient().rpc("review_seller_application_document", {
    p_document_id: documentId,
    p_status: status,
    p_reason: reason || null,
  });
  if (error) throw error;
}

export async function createSellerDocumentSignedUrl(storagePath: string) {
  const { data, error } = await getSupabaseClient()
    .storage.from("seller-documents")
    .createSignedUrl(storagePath, 60);
  if (error) throw error;
  return data.signedUrl;
}

export function sellerApplicationStatusLabel(status: SellerApplicationStatus) {
  return status.replaceAll("_", " ");
}

export function sellerDocumentStatusLabel(status: SellerApplicationDocumentStatus) {
  return status.replaceAll("_", " ");
}
