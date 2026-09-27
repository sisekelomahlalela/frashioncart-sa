import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured, setAuthRememberMe } from "@/lib/supabase/client";

export type Role = "customer" | "brand" | "admin";
export type BrandStatus = "pending" | "under_review" | "approved" | "rejected" | "suspended";

export type Address = {
  id: string;
  label: string;
  fullName: string;
  street: string;
  suburb: string;
  city: string;
  province: string;
  postalCode: string;
  phone: string;
};

export type User = {
  id: string;
  email: string;
  emailVerified: boolean;
  role: Role;
  firstName: string;
  lastName: string;
  phone?: string;
  brandName?: string;
  brandTagline?: string;
  brandLocation?: string;
  brandId?: string;
  brandStatus?: BrandStatus;
  sellerApplicationId?: string;
  sellerApplicationNumber?: string;
  sellerApplicationStatus?:
    | "draft"
    | "submitted"
    | "under_review"
    | "action_required"
    | "approved"
    | "rejected"
    | "suspended";
  sellerApplicationActionReason?: string;
  sellerApplicationRejectionReason?: string;
  pendingSellerOnboarding?: boolean;
  addresses: Address[];
  createdAt: string;
};

type SignupData = Pick<
  User,
  | "firstName"
  | "lastName"
  | "email"
  | "role"
  | "phone"
  | "brandName"
  | "brandTagline"
  | "brandLocation"
> & {
  password: string;
};
type AuthResult = { ok: true; needsEmailConfirmation?: boolean } | { ok: false; error: string };
type AuthContextType = {
  user: User | null;
  ready: boolean;
  users: User[];
  signup: (data: SignupData) => Promise<AuthResult>;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<AuthResult>;
  loginWithGoogle: (options?: {
    rememberMe?: boolean;
    sellerIntent?: boolean;
  }) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
  recoveryPending: boolean;
  clearPasswordRecovery: () => void;
  logout: () => Promise<void>;
  addAddress: (address: Omit<Address, "id">) => Promise<void>;
  removeAddress: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<User>) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);
const SAFE_AUTH_ERROR = "Something went wrong. Please try again.";
const LOCAL_USERS_KEY = "frashioncart.auth.users";
const LOCAL_SESSION_KEY = "frashioncart.auth.session";

function clearLegacyLocalAuth() {
  try {
    localStorage.removeItem(LOCAL_USERS_KEY);
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // Supabase remains the only auth source if browser storage is unavailable.
  }
}

function safeAuthError(error: unknown, fallback: string) {
  const detail = error as { code?: string; message?: string; name?: string };
  const code = detail?.code?.toLowerCase() ?? "";
  const message = detail?.message?.toLowerCase() ?? "";
  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    detail?.name === "TypeError"
  ) {
    return `Network error: Could not connect to the authentication server. (${detail?.message || "Failed to fetch"})`;
  }
  // Let the API's actual error message pass through if it's present, otherwise fallback
  return detail?.message || fallback;
}

function splitName(fullName: string | null, metadata: Record<string, unknown>) {
  const metadataName = String(metadata.full_name ?? metadata.name ?? "");
  const parts = (fullName ?? metadataName).trim().split(/\s+/).filter(Boolean);
  return {
    firstName: String(metadata.first_name ?? parts[0] ?? ""),
    lastName: String(metadata.last_name ?? parts.slice(1).join(" ")),
  };
}

async function readUser(authUser: SupabaseUser): Promise<User> {
  const supabase = getSupabaseClient();
  const [{ data: profile }, { data: seller }, { data: addresses }, { data: application }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
      supabase
        .from("seller_profiles")
        .select("profile_id,brand_public_id,store_name,store_description,status")
        .eq("profile_id", authUser.id)
        .maybeSingle(),
      supabase.from("addresses").select("*").eq("profile_id", authUser.id),
      supabase
        .from("seller_applications")
        .select("id,application_number,status,action_required_reason,rejection_reason,created_at")
        .eq("profile_id", authUser.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
  const name = splitName(profile?.full_name ?? null, authUser.user_metadata);
  const profileRole = String(profile?.role ?? "");
  const role: Role =
    profileRole === "brand" || profileRole === "seller"
      ? "brand"
      : profileRole === "admin" || profileRole === "super_admin"
        ? "admin"
        : "customer";
  return {
    id: authUser.id,
    email: authUser.email ?? profile?.email ?? "",
    emailVerified: Boolean(authUser.email_confirmed_at ?? profile?.email_verified),
    role,
    firstName: name.firstName,
    lastName: name.lastName,
    phone: profile?.phone ?? undefined,
    brandName: seller?.store_name ?? undefined,
    brandTagline: seller?.store_description ?? undefined,
    brandLocation: "South Africa",
    brandId: seller?.brand_public_id ?? undefined,
    brandStatus: seller?.status as BrandStatus | undefined,
    sellerApplicationId: application?.id,
    sellerApplicationNumber: application?.application_number,
    sellerApplicationStatus: application?.status,
    sellerApplicationActionReason: application?.action_required_reason ?? undefined,
    sellerApplicationRejectionReason: application?.rejection_reason ?? undefined,
    pendingSellerOnboarding: role !== "brand" && authUser.user_metadata?.signup_intent === "seller",
    addresses: (addresses ?? []).map((address) => ({
      id: address.id,
      label: address.type === "billing" ? "Billing" : "Home",
      fullName: address.full_name,
      street: address.line1,
      suburb: address.suburb ?? "",
      city: address.city,
      province: address.province,
      postalCode: address.postal_code,
      phone: address.phone,
    })),
    createdAt: profile?.created_at ?? authUser.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(false);

  useEffect(() => {
    clearLegacyLocalAuth();
    if (!isSupabaseConfigured) {
      setUser(null);
      setReady(true);
      return;
    }
    const supabase = getSupabaseClient();
    let active = true;
    void supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (active && data.user) setUser(await readUser(data.user));
        if (active) setReady(true);
      })
      .catch(() => active && setReady(true));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryPending(true);
      if (!session?.user) {
        setUser(null);
        return;
      }
      void readUser(session.user).then((next) => active && setUser(next));
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signup = async (data: SignupData): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      clearLegacyLocalAuth();
      return { ok: false, error: "Account sign-up is unavailable until Supabase is configured." };
    }
    try {
      setAuthRememberMe(true);
      const supabase = getSupabaseClient();
      const { data: result, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            first_name: data.firstName,
            last_name: data.lastName,
            full_name: `${data.firstName} ${data.lastName}`.trim(),
            phone: data.phone,
            requested_role: "customer",
            signup_intent: data.role === "brand" ? "seller" : "shopper",
          },
        },
      });
      if (error) throw error;
      if (result.session && result.user) setUser(await readUser(result.user));
      return { ok: true, needsEmailConfirmation: !result.session };
    } catch (error) {
      console.error("Sign-up failed", error);
      return { ok: false, error: safeAuthError(error, SAFE_AUTH_ERROR) };
    }
  };

  const login = async (
    identifier: string,
    password: string,
    rememberMe = true,
  ): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      clearLegacyLocalAuth();
      return { ok: false, error: "Sign-in is unavailable until Supabase is configured." };
    }
    try {
      setAuthRememberMe(rememberMe);
      const supabase = getSupabaseClient();
      const email = identifier.trim().toLowerCase();
      if (identifier.trim().toUpperCase().startsWith("FC-BR-")) {
        return { ok: false, error: "Invalid sign-in details." };
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) setUser(await readUser(data.user));
      return { ok: true };
    } catch (error) {
      console.error("Sign-in failed", error);
      return { ok: false, error: safeAuthError(error, "Email or password is incorrect.") };
    }
  };

  const loginWithGoogle = async (
    options: {
      rememberMe?: boolean;
      sellerIntent?: boolean;
    } = {},
  ): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { ok: false, error: "Google sign-in needs Supabase to be configured." };
    }
    try {
      setAuthRememberMe(options.rememberMe ?? true);
      if (options.sellerIntent) {
        sessionStorage.setItem("frashioncart.auth.seller-intent", "true");
      } else {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      }
      const { error } = await getSupabaseClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/login`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
      return { ok: true };
    } catch (error) {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      console.error("Google sign-in failed", error);
      return {
        ok: false,
        error: "Google sign-in couldn't be completed. Please try again.",
      };
    }
  };

  const requestPasswordReset = async (email: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { ok: false, error: "Password recovery is unavailable until Supabase is configured." };
    }
    try {
      const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      return { ok: true };
    } catch (error) {
      console.error("Password reset request failed", error);
      return { ok: false, error: SAFE_AUTH_ERROR };
    }
  };

  const updatePassword = async (password: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { ok: false, error: "Password recovery is unavailable until Supabase is configured." };
    }
    try {
      const { error } = await getSupabaseClient().auth.updateUser({ password });
      if (error) throw error;
      setRecoveryPending(false);
      return { ok: true };
    } catch (error) {
      console.error("Password update failed", error);
      return { ok: false, error: SAFE_AUTH_ERROR };
    }
  };

  const refreshUser = async () => {
    if (!isSupabaseConfigured) return;
    const { data, error } = await getSupabaseClient().auth.getUser();
    if (error) throw error;
    setUser(data.user ? await readUser(data.user) : null);
  };

  const clearPasswordRecovery = () => setRecoveryPending(false);

  const logout = async () => {
    if (!isSupabaseConfigured) {
      clearLegacyLocalAuth();
      setUser(null);
      return;
    }
    await getSupabaseClient().auth.signOut();
    setUser(null);
  };

  const addAddress = async (address: Omit<Address, "id">) => {
    if (!user) return;
    const { data, error } = await getSupabaseClient()
      .from("addresses")
      .insert({
        profile_id: user.id,
        type: address.label.toLowerCase().includes("billing") ? "billing" : "shipping",
        full_name: address.fullName,
        line1: address.street,
        suburb: address.suburb || null,
        city: address.city,
        province: address.province,
        postal_code: address.postalCode,
        phone: address.phone,
        is_default: false,
      })
      .select()
      .single();
    if (error) throw error;
    setUser((current) =>
      current
        ? { ...current, addresses: [...current.addresses, { ...address, id: data.id }] }
        : current,
    );
  };

  const removeAddress = async (id: string) => {
    await getSupabaseClient()
      .from("addresses")
      .delete()
      .eq("id", id)
      .eq("profile_id", user?.id ?? "");
    setUser((current) =>
      current
        ? { ...current, addresses: current.addresses.filter((address) => address.id !== id) }
        : current,
    );
  };
  const updateProfile = async (patch: Partial<User>) => {
    if (!user || !isSupabaseConfigured) return;
    const { error } = await getSupabaseClient()
      .from("profiles")
      .update({
        full_name: `${patch.firstName ?? user.firstName} ${patch.lastName ?? user.lastName}`.trim(),
        phone: patch.phone ?? user.phone ?? null,
      })
      .eq("id", user.id);
    if (error) throw error;
    const nextUser = { ...user, ...patch };
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        users: user ? [user] : [],
        signup,
        login,
        loginWithGoogle,
        requestPasswordReset,
        updatePassword,
        refreshUser,
        recoveryPending,
        clearPasswordRecovery,
        logout,
        addAddress,
        removeAddress,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
