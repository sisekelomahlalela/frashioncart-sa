import { firebaseAdminAuth } from "./firebase-admin";
import { createClient } from "@supabase/supabase-js";
import jwt from "jsonwebtoken";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
const SUPABASE_JWT_SECRET = process.env.SUPABASE_JWT_SECRET || "your-super-secret-jwt-token-with-at-least-32-characters-long";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

export async function exchangeFirebaseToken(firebaseToken: string) {
  // 1. Verify the Firebase token
  const decodedToken = await firebaseAdminAuth.verifyIdToken(firebaseToken);
  const { uid, email, name, picture } = decodedToken;

  // 2. Check if identity exists in user_identities
  let { data: identity, error: identityError } = await supabase
    .from("user_identities")
    .select("profile_id")
    .eq("firebase_uid", uid)
    .single();

  let profileId: string;

  if (identityError || !identity) {
    // 3. If no identity, create one.
    // Create new UUID for the profile (crypto might need to be imported or we can use crypto.randomUUID if available in Node 19+)
    profileId = crypto.randomUUID();

    // Insert into profiles
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: profileId,
        email: email || `${uid}@placeholder.email.com`,
        full_name: name || null,
        avatar_url: picture || null,
        role: "customer",
      });
      
    if (profileError) {
      throw new Error(`Failed to create profile: ${profileError.message}`);
    }

    // Insert into customer_profiles
    const { error: customerError } = await supabase
      .from("customer_profiles")
      .insert({
        user_id: profileId,
      });

    if (customerError && customerError.code !== '23505') { // ignore duplicate just in case
      throw new Error(`Failed to create customer profile: ${customerError.message}`);
    }

    // Insert into user_identities
    const { error: newIdentityError } = await supabase
      .from("user_identities")
      .insert({
        firebase_uid: uid,
        profile_id: profileId,
      });

    if (newIdentityError) {
      throw new Error(`Failed to create user identity: ${newIdentityError.message}`);
    }
  } else {
    profileId = identity.profile_id;
  }

  // 4. Mint Supabase JWT
  const payload = {
    aud: "authenticated",
    role: "authenticated",
    sub: profileId,
    email: email,
  };

  const supabaseToken = jwt.sign(payload, SUPABASE_JWT_SECRET, { expiresIn: "1h" });

  return { supabaseToken, profile: { id: profileId, email, name, picture } };
}
