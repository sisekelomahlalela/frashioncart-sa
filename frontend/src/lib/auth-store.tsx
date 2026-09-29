import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  updatePassword as updateFirebasePassword,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  getCurrentFirebaseUser,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  subscribeToAuthState,
} from "./firebase-auth";
import { getFirebaseAuth } from "./firebase";
import {
  getAuthRememberMe,
  getSupabaseClient,
  isSupabaseConfigured,
  setAuthRememberMe,
} from "@/lib/supabase/client";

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
    // Browser storage is optional; Firebase Auth manages its own credential persistence.
  }
}

function safeAuthError(error: unknown, fallback: string) {
  const detail = error as { message?: string; name?: string };
  const message = detail?.message?.toLowerCase() ?? "";
  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    detail?.name === "TypeError"
  ) {
    return `Network error: Could not connect to the authentication server. (${detail?.message || "Failed to fetch"})`;
  }
  // Keep Firebase's error message available to the existing UI.
  return detail?.message || fallback;
}

function splitName(fullName: string | null) {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: String(parts[0] ?? ""),
    lastName: String(parts.slice(1).join(" ")),
  };
}

function hasSellerIntent() {
  try {
    return sessionStorage.getItem("frashioncart.auth.seller-intent") === "true";
  } catch {
    return false;
  }
}

function readFirebaseUser(authUser: FirebaseUser): User {
  const name = splitName(authUser.displayName);
  return {
    id: authUser.uid,
    email: authUser.email ?? "",
    emailVerified: authUser.emailVerified,
    role: "customer",
    firstName: name.firstName,
    lastName: name.lastName,
    phone: authUser.phoneNumber ?? undefined,
    pendingSellerOnboarding: hasSellerIntent(),
    addresses: [],
    createdAt: authUser.metadata.creationTime ?? new Date().toISOString(),
  };
}

async function configureFirebasePersistence(remember: boolean) {
  await setPersistence(
    getFirebaseAuth(),
    remember ? browserLocalPersistence : browserSessionPersistence,
  );
  setAuthRememberMe(remember);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(false);

  useEffect(() => {
    clearLegacyLocalAuth();
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void configureFirebasePersistence(getAuthRememberMe())
      .then(() => {
        if (!active) return;
        const currentUser = getCurrentFirebaseUser();
        setUser(currentUser ? readFirebaseUser(currentUser) : null);
        setReady(true);
        unsubscribe = subscribeToAuthState((firebaseUser) => {
          if (!active) return;
          setUser(firebaseUser ? readFirebaseUser(firebaseUser) : null);
          setReady(true);
        });
      })
      .catch((error) => {
        console.error("Firebase authentication setup failed", error);
        if (!active) return;
        setUser(null);
        setReady(true);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signup = async (data: SignupData): Promise<AuthResult> => {
    try {
      await configureFirebasePersistence(true);
      if (data.role === "brand") {
        sessionStorage.setItem("frashioncart.auth.seller-intent", "true");
      } else {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      }
      const result = await signUpWithEmail(
        data.email,
        data.password,
        `${data.firstName} ${data.lastName}`.trim(),
      );
      setUser(readFirebaseUser(result.user));
      return { ok: true };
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
    try {
      await configureFirebasePersistence(rememberMe);
      const email = identifier.trim().toLowerCase();
      if (identifier.trim().toUpperCase().startsWith("FC-BR-")) {
        return { ok: false, error: "Invalid sign-in details." };
      }
      const result = await signInWithEmail(email, password);
      setUser(readFirebaseUser(result.user));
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
    try {
      await configureFirebasePersistence(options.rememberMe ?? true);
      if (options.sellerIntent) {
        sessionStorage.setItem("frashioncart.auth.seller-intent", "true");
      } else {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      }
      const result = await signInWithGoogle();
      setUser(readFirebaseUser(result.user));
      return { ok: true };
    } catch (error) {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      console.error("Google sign-in failed", error);
      return { ok: false, error: safeAuthError(error, SAFE_AUTH_ERROR) };
    }
  };

  const requestPasswordReset = async (email: string): Promise<AuthResult> => {
    try {
      await sendPasswordReset(email);
      return { ok: true };
    } catch (error) {
      console.error("Password reset request failed", error);
      return { ok: false, error: safeAuthError(error, SAFE_AUTH_ERROR) };
    }
  };

  const updatePassword = async (password: string): Promise<AuthResult> => {
    try {
      const currentUser = getCurrentFirebaseUser();
      if (!currentUser) {
        return {
          ok: false,
          error:
            "Complete the password reset from the Firebase email link, then sign in with your new password.",
        };
      }
      await updateFirebasePassword(currentUser, password);
      setRecoveryPending(false);
      return { ok: true };
    } catch (error) {
      console.error("Password update failed", error);
      return { ok: false, error: safeAuthError(error, SAFE_AUTH_ERROR) };
    }
  };

  const refreshUser = async () => {
    const currentUser = getCurrentFirebaseUser();
    setUser(currentUser ? readFirebaseUser(currentUser) : null);
  };

  const clearPasswordRecovery = () => setRecoveryPending(false);

  const logout = async () => {
    await signOutUser();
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
