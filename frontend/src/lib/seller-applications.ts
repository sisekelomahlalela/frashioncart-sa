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

export async function loadMySellerApplication(profileId: string) {
  const { data, error } = await getSupabaseClient()
    .from("seller_applications")
    .select("*")
    .eq("profile_id", profileId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveSellerDraft(draft: SellerApplicationDraft) {
  const { data, error } = await getSupabaseClient().rpc("save_seller_application_draft", {
    p_application_id: draft.applicationId,
    p_seller_type: draft.sellerType,
    p_country: draft.country,
    p_personal_details: draft.personalDetails,
    p_business_details: draft.businessDetails,
    p_store_details: draft.storeDetails,
  });
  if (error) throw error;
  return data;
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
  const { error } = await getSupabaseClient().rpc("save_seller_application_payout", {
    p_application_id: applicationId,
    p_account_holder_name: payout.accountHolderName,
    p_bank_name: payout.bankName,
    p_account_number: payout.accountNumber,
    p_account_type: payout.accountType || null,
    p_branch_code: payout.branchCode || null,
    p_country: payout.country,
    p_currency: payout.currency,
  });
  if (error) throw error;
}

export async function hasSavedPayout(applicationId: string) {
  const { data, error } = await getSupabaseClient().rpc("has_seller_application_payout", {
    p_application_id: applicationId,
  });
  if (error) throw error;
  return data;
}

export async function loadSellerRequirements(sellerType: SellerType, country: string) {
  const supabase = getSupabaseClient();
  const [fields, documents, agreements] = await Promise.all([
    supabase.from("seller_onboarding_field_requirements").select("*").eq("is_active", true),
    supabase.from("seller_document_requirements").select("*").eq("is_active", true),
    supabase.from("seller_agreement_versions").select("*").eq("is_active", true),
  ]);
  if (fields.error) throw fields.error;
  if (documents.error) throw documents.error;
  if (agreements.error) throw agreements.error;
  const matches = <T extends { seller_type: SellerType | null; country: string | null }>(
    rows: T[],
  ) =>
    rows.filter(
      (row) =>
        (!row.seller_type || row.seller_type === sellerType) &&
        (!row.country || row.country.toLowerCase() === country.toLowerCase()),
    );
  return {
    fields: matches(fields.data ?? []),
    documents: matches(documents.data ?? []),
    agreements: agreements.data ?? [],
  };
}

export async function loadSellerDocuments(applicationId: string) {
  const { data, error } = await getSupabaseClient()
    .from("seller_application_documents")
    .select("*")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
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
  const supabase = getSupabaseClient();
  const previous = await supabase
    .from("seller_application_documents")
    .select("version")
    .eq("application_id", applicationId)
    .eq("document_type", documentType)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previous.error) throw previous.error;
  const version = (previous.data?.version ?? 0) + 1;
  const extension =
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "bin";
  const safeDocumentType =
    documentType
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .slice(0, 80) || "other";
  const path = `${applicationId}/${safeDocumentType}/${version}-${crypto.randomUUID()}.${extension}`;
  const upload = await supabase.storage.from("seller-documents").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (upload.error) throw upload.error;
  const { data, error } = await supabase
    .from("seller_application_documents")
    .insert({
      application_id: applicationId,
      document_type: safeDocumentType,
      storage_path: path,
      file_name: file.name,
      content_type: file.type,
      file_size_bytes: file.size,
      version,
      uploaded_by: profileId,
    })
    .select()
    .single();
  if (error) {
    await supabase.storage.from("seller-documents").remove([path]);
    throw error;
  }
  return data;
}

export async function acceptSellerAgreement(applicationId: string, agreementVersionId: string) {
  const { error } = await getSupabaseClient().rpc("accept_seller_agreement", {
    p_application_id: applicationId,
    p_agreement_version_id: agreementVersionId,
  });
  if (error) throw error;
}

export async function submitSellerApplication(applicationId: string) {
  const { data, error } = await getSupabaseClient().rpc("submit_seller_application", {
    p_application_id: applicationId,
  });
  if (error) throw error;
  return data;
}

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
