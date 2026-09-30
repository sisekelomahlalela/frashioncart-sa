import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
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
  setAuthRememberMe,
  setSupabaseToken,
  recreateSupabaseClient,
} from "@/lib/supabase/client";

export type Role = "customer" | "seller" | "admin" | "super_admin";
export type BrandStatus = "pending" | "under_review" | "approved" | "rejected" | "suspended";

export type Address = {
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
};

export type User = {
  id: string; // profile UUID from database
  firebaseUid: string;
  email: string;
  emailVerified: boolean;
  role: Role;
  firstName: string;
  lastName: string;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  // Seller info
  sellerProfileId: string | null;
  sellerStatus: string | null;
  storeName: string | null;
  brandPublicId: string | null;
  // Seller application
  sellerApplicationId: string | null;
  sellerApplicationStatus: string | null;
  sellerApplicationNumber: string | null;
  sellerApplicationActionReason: string | null;
  sellerApplicationRejectionReason: string | null;
  // Brand
  brandId: string | null;
  brandName: string | null;
  // Convenience
  pendingSellerOnboarding: boolean;
  // Addresses
  addresses: Address[];
  createdAt: string;
};

type SignupData = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: "customer" | "brand";
  phone?: string;
  brandName?: string;
  brandTagline?: string;
  brandLocation?: string;
};

type AuthResult = { ok: true; needsEmailConfirmation?: boolean } | { ok: false; error: string };

type AuthContextType = {
  user: User | null;
  ready: boolean;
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
  updateAddress: (id: string, address: Partial<Address>) => Promise<void>;
  setDefaultAddress: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, "firstName" | "lastName" | "phone">>) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);
const SAFE_AUTH_ERROR = "Something went wrong. Please try again.";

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
  return detail?.message || fallback;
}

function hasSellerIntent() {
  try {
    return sessionStorage.getItem("frashioncart.auth.seller-intent") === "true";
  } catch {
    return false;
  }
}

async function configureFirebasePersistence(remember: boolean) {
  await setPersistence(
    getFirebaseAuth(),
    remember ? browserLocalPersistence : browserSessionPersistence,
  );
  setAuthRememberMe(remember);
}

/**
 * Call the server to exchange a Firebase ID token for a full application identity.
 * This is the core identity bridge between Firebase Auth and the Supabase database.
 */
async function resolveAppIdentity(firebaseUser: FirebaseUser): Promise<User> {
  const firebaseToken = await firebaseUser.getIdToken();
  const response = await fetch("/api/auth/exchange", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ firebaseToken }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(body.error || `Identity resolution failed (${response.status})`);
  }

  const identity = await response.json();

  // Store the Supabase token for RLS operations
  setSupabaseToken(identity.supabaseToken);
  recreateSupabaseClient();

  return {
    id: identity.profileId,
    firebaseUid: firebaseUser.uid,
    email: identity.email,
    emailVerified: identity.emailVerified,
    role: identity.role as Role,
    firstName: identity.firstName,
    lastName: identity.lastName,
    fullName: identity.fullName,
    phone: identity.phone,
    avatarUrl: identity.avatarUrl,
    isActive: identity.isActive,
    sellerProfileId: identity.sellerProfileId,
    sellerStatus: identity.sellerStatus,
    storeName: identity.storeName,
    brandPublicId: identity.brandPublicId,
    sellerApplicationId: identity.sellerApplicationId,
    sellerApplicationStatus: identity.sellerApplicationStatus,
    sellerApplicationNumber: identity.sellerApplicationNumber,
    sellerApplicationActionReason: identity.sellerApplicationActionReason,
    sellerApplicationRejectionReason: identity.sellerApplicationRejectionReason,
    brandId: identity.brandId,
    brandName: identity.brandName,
    pendingSellerOnboarding: hasSellerIntent() && !identity.sellerApplicationId,
    addresses: identity.addresses ?? [],
    createdAt: identity.createdAt,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(false);

  const bootstrapIdentity = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (!firebaseUser) {
      setSupabaseToken(null);
      recreateSupabaseClient();
      setUser(null);
      return;
    }
    try {
      const appUser = await resolveAppIdentity(firebaseUser);
      setUser(appUser);
    } catch (err) {
      console.error("Identity resolution failed, falling back to Firebase-only:", err);
      // Fallback: create minimal user from Firebase data so the app isn't broken
      const parts = (firebaseUser.displayName ?? "").trim().split(/\s+/).filter(Boolean);
      setUser({
        id: firebaseUser.uid, // Temporary - won't work for DB operations
        firebaseUid: firebaseUser.uid,
        email: firebaseUser.email ?? "",
        emailVerified: firebaseUser.emailVerified,
        role: "customer",
        firstName: parts[0] ?? "",
        lastName: parts.slice(1).join(" "),
        fullName: firebaseUser.displayName,
        phone: firebaseUser.phoneNumber,
        avatarUrl: firebaseUser.photoURL,
        isActive: true,
        sellerProfileId: null,
        sellerStatus: null,
        storeName: null,
        brandPublicId: null,
        sellerApplicationId: null,
        sellerApplicationStatus: null,
        sellerApplicationNumber: null,
        sellerApplicationActionReason: null,
        sellerApplicationRejectionReason: null,
        brandId: null,
        brandName: null,
        pendingSellerOnboarding: hasSellerIntent(),
        addresses: [],
        createdAt: firebaseUser.metadata.creationTime ?? new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void configureFirebasePersistence(getAuthRememberMe())
      .then(async () => {
        if (!active) return;
        const currentUser = getCurrentFirebaseUser();
        await bootstrapIdentity(currentUser);
        if (!active) return;
        setReady(true);
        unsubscribe = subscribeToAuthState(async (firebaseUser) => {
          if (!active) return;
          await bootstrapIdentity(firebaseUser);
          if (!active) return;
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
  }, [bootstrapIdentity]);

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
      await bootstrapIdentity(result.user);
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
      await bootstrapIdentity(result.user);
      return { ok: true };
    } catch (error) {
      console.error("Sign-in failed", error);
      return { ok: false, error: safeAuthError(error, "Email or password is incorrect.") };
    }
  };

  const loginWithGoogle = async (
    options: { rememberMe?: boolean; sellerIntent?: boolean } = {},
  ): Promise<AuthResult> => {
    try {
      await configureFirebasePersistence(options.rememberMe ?? true);
      if (options.sellerIntent) {
        sessionStorage.setItem("frashioncart.auth.seller-intent", "true");
      } else {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      }
      const result = await signInWithGoogle();
      await bootstrapIdentity(result.user);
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
          error: "Complete the password reset from the email link, then sign in with your new password.",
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
    await bootstrapIdentity(currentUser);
  };

  const clearPasswordRecovery = () => setRecoveryPending(false);

  const logout = async () => {
    await signOutUser();
    setSupabaseToken(null);
    recreateSupabaseClient();
    sessionStorage.removeItem("frashioncart.auth.seller-intent");
    setUser(null);
  };

  const addAddress = async (address: Omit<Address, "id">) => {
    if (!user) return;
    const firebaseUser = getCurrentFirebaseUser();
    if (!firebaseUser) throw new Error("Not authenticated");
    const token = await firebaseUser.getIdToken();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(address),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Failed to add address");
    }
    const newAddress = await res.json();
    setUser((current) =>
      current
        ? { ...current, addresses: [...current.addresses, newAddress] }
        : current,
    );
  };

  const removeAddress = async (id: string) => {
    if (!user) return;
    const firebaseUser = getCurrentFirebaseUser();
    if (!firebaseUser) throw new Error("Not authenticated");
    const token = await firebaseUser.getIdToken();
    const res = await fetch(`/api/addresses/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Failed to remove address");
    }
    setUser((current) =>
      current
        ? { ...current, addresses: current.addresses.filter((a) => a.id !== id) }
        : current,
    );
  };

  const updateAddress = async (id: string, patch: Partial<Address>) => {
    if (!user) return;
    const firebaseUser = getCurrentFirebaseUser();
    if (!firebaseUser) throw new Error("Not authenticated");
    const token = await firebaseUser.getIdToken();
    const res = await fetch(`/api/addresses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Failed to update address");
    }
    const updated = await res.json();
    setUser((current) =>
      current
        ? {
            ...current,
            addresses: current.addresses.map((a) => (a.id === id ? { ...a, ...updated } : a)),
          }
        : current,
    );
  };

  const setDefaultAddress = async (id: string) => {
    if (!user) return;
    const firebaseUser = getCurrentFirebaseUser();
    if (!firebaseUser) throw new Error("Not authenticated");
    const token = await firebaseUser.getIdToken();
    const res = await fetch(`/api/addresses/${id}/default`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Failed to set default address");
    }
    setUser((current) =>
      current
        ? {
            ...current,
            addresses: current.addresses.map((a) => ({ ...a, isDefault: a.id === id })),
          }
        : current,
    );
  };

  const updateProfile = async (
    patch: Partial<Pick<User, "firstName" | "lastName" | "phone">>,
  ) => {
    if (!user) return;
    const firebaseUser = getCurrentFirebaseUser();
    if (!firebaseUser) throw new Error("Not authenticated");
    const token = await firebaseUser.getIdToken();
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Failed to update profile");
    }
    const updated = await res.json();
    setUser((current) =>
      current ? { ...current, ...updated } : current,
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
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
        updateAddress,
        setDefaultAddress,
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
