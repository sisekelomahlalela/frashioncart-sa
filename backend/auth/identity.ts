import { firebaseAdminAuth } from "./firebase-admin";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import jwt from "jsonwebtoken";
import crypto from "crypto";

let serviceClient: SupabaseClient | null = null;

function getServiceSupabaseClient(): SupabaseClient {
  if (serviceClient) return serviceClient;
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase service role credentials are not configured. Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  serviceClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return serviceClient;
}

export async function verifyFirebaseRequest(request: Request) {
  const authHeader = request.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer (.+)$/);
  if (!match) throw new Error("Missing Authorization Bearer token");
  const idToken = match[1];
  const decoded = await firebaseAdminAuth.verifyIdToken(idToken);
  if (decoded.firebase?.sign_in_provider !== "google.com") {
    throw new Error("Google sign-in is required.");
  }
  return decoded;
}

/**
 * Given a verified Firebase request, resolve the profile_id and return a service-role Supabase client.
 */
export async function resolveProfileFromRequest(request: Request) {
  const decoded = await verifyFirebaseRequest(request);
  const supabase = getServiceSupabaseClient();

  const { data: identity } = await supabase
    .from("user_identities")
    .select("profile_id")
    .eq("firebase_uid", decoded.uid)
    .single();

  if (!identity) throw new Error("User identity not found. Please sign in again.");
  return { profileId: identity.profile_id as string, supabase, decoded };
}

export async function verifyAdminRoleForFirebaseUid(firebaseUid: string) {
  const supabase = getServiceSupabaseClient();

  const { data: identity, error: identityError } = await supabase
    .from("user_identities")
    .select("profile_id")
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();

  if (identityError) {
    throw identityError;
  }

  if (!identity?.profile_id) {
    return { authorized: false, reason: "User is not associated with a FrashionCart profile." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", identity.profile_id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile || !profile.is_active) {
    return { authorized: false, profileId: identity.profile_id, reason: "Account is inactive." };
  }

  const isAdmin = profile.role === "admin" || profile.role === "super_admin";
  return {
    authorized: isAdmin,
    profileId: profile.id,
    role: profile.role,
    reason: isAdmin ? undefined : "User does not have admin privileges.",
  };
}

export type AppIdentity = {
  profileId: string;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  sellerProfileId: string | null;
  sellerStatus: string | null;
  storeName: string | null;
  brandPublicId: string | null;
  sellerApplicationId: string | null;
  sellerApplicationStatus: string | null;
  sellerApplicationNumber: string | null;
  sellerApplicationActionReason: string | null;
  sellerApplicationRejectionReason: string | null;
  brandId: string | null;
  brandName: string | null;
  addresses: Array<{
    id: string;
    type: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    suburb: string | null;
    city: string;
    province: string;
    postalCode: string;
    country: string;
    isDefault: boolean;
  }>;
  supabaseToken: string;
};

function splitName(fullName: string | null): { firstName: string; lastName: string } {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
  };
}

/**
 * Exchange a Firebase ID token for a full application identity.
 */
export async function exchangeFirebaseToken(firebaseToken: string): Promise<AppIdentity> {
  const decoded = await firebaseAdminAuth.verifyIdToken(firebaseToken);
  if (decoded.firebase?.sign_in_provider !== "google.com") {
    throw new Error("Google sign-in is required.");
  }
  const { uid: firebaseUid, email, email_verified, name: displayName, picture } = decoded;

  if (!email) throw new Error("Firebase user has no email address");

  const supabase = getServiceSupabaseClient();
  const normalizedEmail = email.toLowerCase();
  const lastLoginAt = new Date().toISOString();

  // Step 1: Check if identity mapping already exists
  const { data: existingMapping } = await supabase
    .from("user_identities")
    .select("profile_id")
    .eq("firebase_uid", firebaseUid)
    .maybeSingle();

  let profileId: string;

  if (existingMapping?.profile_id) {
    profileId = existingMapping.profile_id;
    const { error: profileUpdateError } = await supabase
      .from("profiles")
      .update({
        email: normalizedEmail,
        email_verified: email_verified ?? false,
        last_login_at: lastLoginAt,
      })
      .eq("id", profileId);
    if (profileUpdateError) {
      throw new Error(`Failed to update user profile: ${profileUpdateError.message}`);
    }
  } else {
    // Step 2: Try to find existing profile by email (migration case)
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    if (existingProfile) {
      profileId = existingProfile.id;
      const { error: mapError } = await supabase.from("user_identities").insert({
        firebase_uid: firebaseUid,
        profile_id: profileId,
      });
      if (mapError && mapError.code !== "23505") {
        throw new Error(`Failed to link authentication identity: ${mapError.message}`);
      }
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({
          email: normalizedEmail,
          email_verified: email_verified ?? false,
          last_login_at: lastLoginAt,
        })
        .eq("id", profileId);
      if (profileUpdateError) {
        throw new Error(`Failed to update user profile: ${profileUpdateError.message}`);
      }
    } else {
      // Step 3: Create new customer profile
      profileId = crypto.randomUUID();
      const { error: profileError } = await supabase.from("profiles").insert({
        id: profileId,
        email: normalizedEmail,
        full_name: displayName ?? null,
        avatar_url: picture ?? null,
        role: "customer",
        email_verified: email_verified ?? false,
        is_active: true,
        last_login_at: lastLoginAt,
      });
      if (profileError) {
        console.error("Failed to create profile:", profileError);
        throw new Error("Failed to create user profile.");
      }
      const { error: mapError } = await supabase.from("user_identities").insert({
        firebase_uid: firebaseUid,
        profile_id: profileId,
      });
      if (mapError) {
        console.error("Failed to create identity mapping:", mapError);
        throw new Error("Failed to link authentication identity.");
      }
    }
  }

  // Step 4: Fetch complete profile data
  const { data: profile, error: profileFetchError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", profileId)
    .single();

  if (profileFetchError || !profile) {
    throw new Error("Failed to load user profile.");
  }

  if (profile.role === "customer") {
    const { error: customerProfileError } = await supabase.from("customer_profiles").upsert(
      {
        user_id: profileId,
        email: profile.email,
        full_name: profile.full_name,
        auth_provider: "google",
        role: "customer",
        email_verified: email_verified ?? false,
        last_login_at: lastLoginAt,
      },
      { onConflict: "user_id" },
    );
    if (customerProfileError) {
      throw new Error(`Failed to update customer profile: ${customerProfileError.message}`);
    }
  }

  // Step 5: Fetch seller profile if exists
  let sellerProfileId: string | null = null;
  let sellerStatus: string | null = null;
  let storeName: string | null = null;
  let brandPublicId: string | null = null;

  const { data: sellerProfile } = await supabase
    .from("seller_profiles")
    .select("id, status, store_name, brand_public_id")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (sellerProfile) {
    sellerProfileId = sellerProfile.id;
    sellerStatus = sellerProfile.status;
    storeName = sellerProfile.store_name;
    brandPublicId = (sellerProfile as Record<string, unknown>).brand_public_id as string | null;
  }

  // Step 6: Fetch seller application if exists
  let sellerApplicationId: string | null = null;
  let sellerApplicationStatus: string | null = null;
  let sellerApplicationNumber: string | null = null;
  let sellerApplicationActionReason: string | null = null;
  let sellerApplicationRejectionReason: string | null = null;

  const { data: sellerApp } = await supabase
    .from("seller_applications")
    .select("id, status, application_number, action_required_reason, rejection_reason")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .maybeSingle();

  if (sellerApp) {
    sellerApplicationId = sellerApp.id;
    sellerApplicationStatus = sellerApp.status;
    sellerApplicationNumber = (sellerApp as Record<string, unknown>).application_number as
      string | null;
    sellerApplicationActionReason = (sellerApp as Record<string, unknown>)
      .action_required_reason as string | null;
    sellerApplicationRejectionReason = (sellerApp as Record<string, unknown>).rejection_reason as
      string | null;
  }

  // Step 7: Fetch brand info
  let brandId: string | null = null;
  let brandName: string | null = null;
  if (sellerProfileId) {
    const { data: brand } = await supabase
      .from("brands")
      .select("id, name")
      .eq("seller_id", sellerProfileId)
      .maybeSingle();
    if (brand) {
      brandId = brand.id;
      brandName = brand.name;
    }
  }

  // Step 8: Fetch addresses
  const { data: addressRows } = await supabase
    .from("addresses")
    .select("*")
    .eq("profile_id", profileId)
    .is("deleted_at", null)
    .order("is_default", { ascending: false });

  const addresses = (addressRows ?? []).map((a: Record<string, unknown>) => ({
    id: a.id as string,
    type: a.type as string,
    fullName: a.full_name as string,
    phone: a.phone as string,
    line1: a.line1 as string,
    line2: a.line2 as string | null,
    suburb: a.suburb as string | null,
    city: a.city as string,
    province: a.province as string,
    postalCode: a.postal_code as string,
    country: a.country as string,
    isDefault: a.is_default as boolean,
  }));

  // Step 9: Mint Supabase JWT
  const jwtSecret = process.env.SUPABASE_JWT_SECRET;
  if (!jwtSecret) throw new Error("SUPABASE_JWT_SECRET is not configured.");

  const supabaseToken = jwt.sign(
    {
      aud: "authenticated",
      role: "authenticated",
      sub: profileId,
      email: profile.email,
      iat: Math.floor(Date.now() / 1000),
    },
    jwtSecret,
    { expiresIn: "1h" },
  );

  const names = splitName(profile.full_name);

  return {
    profileId,
    email: profile.email,
    emailVerified: profile.email_verified ?? false,
    fullName: profile.full_name,
    firstName: names.firstName,
    lastName: names.lastName,
    phone: profile.phone,
    avatarUrl: profile.avatar_url,
    role: profile.role,
    isActive: profile.is_active,
    createdAt: profile.created_at,
    sellerProfileId,
    sellerStatus,
    storeName,
    brandPublicId,
    sellerApplicationId,
    sellerApplicationStatus,
    sellerApplicationNumber,
    sellerApplicationActionReason,
    sellerApplicationRejectionReason,
    brandId,
    brandName,
    addresses,
    supabaseToken,
  };
}
