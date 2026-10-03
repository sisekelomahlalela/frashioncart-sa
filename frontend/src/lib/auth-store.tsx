import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { browserLocalPersistence, setPersistence, type User as FirebaseUser } from "firebase/auth";
import {
  getCurrentFirebaseUser,
  signInWithGoogle,
  signOutUser,
  subscribeToAuthState,
} from "./firebase-auth";
import { getFirebaseAuth } from "./firebase";
import { setSupabaseToken, recreateSupabaseClient } from "@/lib/supabase/client";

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

type AuthResult = { ok: true } | { ok: false; error: string };

type AuthContextType = {
  user: User | null;
  ready: boolean;
  loginWithGoogle: (options?: { sellerIntent?: boolean }) => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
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

async function configureFirebasePersistence() {
  await setPersistence(getFirebaseAuth(), browserLocalPersistence);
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

  const bootstrapIdentity = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (!firebaseUser) {
      setSupabaseToken(null);
      recreateSupabaseClient();
      setUser(null);
      return;
    }
    const appUser = await resolveAppIdentity(firebaseUser);
    setUser(appUser);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void configureFirebasePersistence()
      .then(async () => {
        if (!active) return;
        const currentUser = getCurrentFirebaseUser();
        try {
          await bootstrapIdentity(currentUser);
        } catch (error) {
          console.error("Firebase identity resolution failed", error);
          setUser(null);
        }
        if (!active) return;
        setReady(true);
        unsubscribe = subscribeToAuthState(async (firebaseUser) => {
          if (!active) return;
          try {
            await bootstrapIdentity(firebaseUser);
          } catch (error) {
            console.error("Firebase identity resolution failed", error);
            setUser(null);
          } finally {
            if (active) setReady(true);
          }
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

  const loginWithGoogle = async (options: { sellerIntent?: boolean } = {}): Promise<AuthResult> => {
    try {
      await configureFirebasePersistence();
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

  const refreshUser = async () => {
    const currentUser = getCurrentFirebaseUser();
    await bootstrapIdentity(currentUser);
  };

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
      current ? { ...current, addresses: [...current.addresses, newAddress] } : current,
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
      current ? { ...current, addresses: current.addresses.filter((a) => a.id !== id) } : current,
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

  const updateProfile = async (patch: Partial<Pick<User, "firstName" | "lastName" | "phone">>) => {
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
    setUser((current) => (current ? { ...current, ...updated } : current));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        loginWithGoogle,
        refreshUser,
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
