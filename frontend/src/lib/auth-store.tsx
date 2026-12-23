import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabase } from "./supabase/client";
import { fetchRemoteProfiles, upsertRemoteProfile } from "./supabase/service";

export type Role = "customer" | "seller" | "brand" | "admin" | "super_admin";
export type BrandStatus = "pending" | "under_review" | "approved" | "rejected" | "suspended";

export type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  suburb: string;
  city: string;
  province: string;
  postalCode: string;
  line1?: string;
  line2?: string | null;
  country?: string;
  isDefault?: boolean;
};

export type User = {
  id: string;
  email: string;
  emailVerified: boolean;
  role: Role;
  firstName: string;
  lastName: string;
  fullName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  sellerProfileId: string | null;
  sellerStatus: string | null;
  brandStatus: BrandStatus | null;
  storeName: string | null;
  brandPublicId: string | null;
  sellerApplicationId: string | null;
  sellerApplicationStatus: string | null;
  sellerApplicationNumber: string | null;
  sellerApplicationActionReason: string | null;
  sellerApplicationRejectionReason: string | null;
  brandId: string | null;
  brandName: string | null;
  brandLocation: string | null;
  brandTagline: string | null;
  pendingSellerOnboarding: boolean;
  addresses: Address[];
  createdAt: string;
};

export type StoredAccount = User & {
  password?: string;
};

type AuthResult = { ok: true } | { ok: false; error: string };
type AuthContextType = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    isSeller?: boolean;
    brandName?: string;
  }) => Promise<AuthResult>;
  loginLocally: (options?: { sellerIntent?: boolean; role?: Role }) => Promise<AuthResult>;
  loginAdmin: (email: string, password: string) => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  addAddress: (address: Omit<Address, "id">) => Promise<void>;
  removeAddress: (id: string) => Promise<void>;
  updateAddress: (id: string, address: Partial<Address>) => Promise<void>;
  setDefaultAddress: (id: string) => Promise<void>;
  updateProfile: (
    patch: Partial<
      Pick<
        User,
        "firstName" | "lastName" | "phone" | "brandName" | "brandLocation" | "brandTagline"
      >
    >,
  ) => Promise<void>;
  updatePassword: (newPassword: string, currentPassword?: string) => Promise<AuthResult>;
  deleteSellerStorefront: (userId?: string) => Promise<{ ok: boolean; error?: string }>;
};

const AuthContext = createContext<AuthContextType | null>(null);
const USER_STORAGE_KEY = "frashioncart.local.user";
const ACCOUNTS_STORAGE_KEY = "frashioncart.accounts";
const SELLER_APPLICATIONS_KEY = "frashioncart.local.seller-applications";

function getSeedAccounts(): StoredAccount[] {
  return [
    {
      id: "admin-root",
      email: "support@frashioncart.co.za",
      emailVerified: true,
      role: "super_admin",
      firstName: "Chief Operations",
      lastName: "Executive",
      fullName: "Chief Operations Executive",
      phone: "+27 11 000 0000",
      avatarUrl: null,
      isActive: true,
      sellerProfileId: null,
      sellerStatus: null,
      brandStatus: null,
      storeName: null,
      brandPublicId: null,
      sellerApplicationId: null,
      sellerApplicationStatus: null,
      sellerApplicationNumber: null,
      sellerApplicationActionReason: null,
      sellerApplicationRejectionReason: null,
      brandId: null,
      brandName: null,
      brandLocation: null,
      brandTagline: null,
      pendingSellerOnboarding: false,
      addresses: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      password: "FrashionCart@2026",
    },
    {
      id: "admin-finance",
      email: "finance@frashioncart.co.za",
      emailVerified: true,
      role: "admin",
      firstName: "Marketplace Settlement",
      lastName: "Officer",
      fullName: "Marketplace Settlement Officer",
      phone: "+27 11 000 0001",
      avatarUrl: null,
      isActive: true,
      sellerProfileId: null,
      sellerStatus: null,
      brandStatus: null,
      storeName: null,
      brandPublicId: null,
      sellerApplicationId: null,
      sellerApplicationStatus: null,
      sellerApplicationNumber: null,
      sellerApplicationActionReason: null,
      sellerApplicationRejectionReason: null,
      brandId: null,
      brandName: null,
      brandLocation: null,
      brandTagline: null,
      pendingSellerOnboarding: false,
      addresses: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      password: "Finance@2026",
    },
  ];
}

function readStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    const seeds = getSeedAccounts();
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(seeds));
    return seeds;
  } catch (error) {
    console.error("Could not read stored accounts", error);
    return getSeedAccounts();
  }
}

export function getRegisteredAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  return readStoredAccounts();
}

function persistAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch (error) {
    console.error("Could not save accounts store", error);
  }
}

function readStoredUser(): User | null {
  try {
    const value = localStorage.getItem(USER_STORAGE_KEY);
    return value ? (JSON.parse(value) as User) : null;
  } catch (error) {
    console.error("Could not read the local profile", error);
    return null;
  }
}

function persistUser(user: User | null) {
  if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_STORAGE_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Ensure accounts store initialized
    readStoredAccounts();
    setUser(readStoredUser());
    setReady(true);

    // Sync remote profiles from Supabase if configured
    void fetchRemoteProfiles().then((remote) => {
      if (remote && remote.length > 0) {
        const local = readStoredAccounts();
        const merged = [...local];
        for (const r of remote) {
          const idx = merged.findIndex(
            (m) => m.id === r.id || m.email.toLowerCase() === r.email.toLowerCase(),
          );
          if (idx >= 0) {
            merged[idx] = { ...merged[idx], ...r };
          } else {
            merged.push(r as StoredAccount);
          }
        }
        persistAccounts(merged);
      }
    });

    const handleStorage = () => {
      setUser(readStoredUser());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateUser = useCallback((update: (current: User) => User) => {
    setUser((current) => {
      if (!current) return current;
      const next = update(current);
      persistUser(next);
      return next;
    });
  }, []);

  const register = async (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    isSeller?: boolean;
    brandName?: string;
  }): Promise<AuthResult> => {
    try {
      const cleanEmail = data.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@") || !cleanEmail.includes(".")) {
        return { ok: false, error: "Please enter a valid email address." };
      }
      if (!data.password || data.password.length < 6) {
        return { ok: false, error: "Password must be at least 6 characters long." };
      }
      if (!data.firstName.trim() || !data.lastName.trim()) {
        return { ok: false, error: "Please provide both first and last name." };
      }
      if (data.isSeller && !data.brandName?.trim()) {
        return { ok: false, error: "Please provide your designer brand or atelier name." };
      }

      const existingAccounts = readStoredAccounts();
      const existing = existingAccounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (existing) {
        return {
          ok: false,
          error: "An account with this email address already exists. Please sign in instead.",
        };
      }

      const id = `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const fullName = `${data.firstName.trim()} ${data.lastName.trim()}`.trim();
      const brandName = data.brandName?.trim() || null;

      const newAccount: StoredAccount = {
        id,
        email: cleanEmail,
        emailVerified: true,
        role: "customer", // Promoted to seller once onboarding is approved
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        fullName,
        phone: data.phone?.trim() || null,
        avatarUrl: null,
        isActive: true,
        sellerProfileId: null,
        sellerStatus: null,
        brandStatus: data.isSeller ? "pending" : null,
        storeName: brandName,
        brandPublicId: null,
        sellerApplicationId: null,
        sellerApplicationStatus: null,
        sellerApplicationNumber: null,
        sellerApplicationActionReason: null,
        sellerApplicationRejectionReason: null,
        brandId: null,
        brandName,
        brandLocation: null,
        brandTagline: null,
        pendingSellerOnboarding: Boolean(data.isSeller),
        addresses: [],
        createdAt: new Date().toISOString(),
        password: data.password,
      };

      persistAccounts([...existingAccounts, newAccount]);

      const { password: _, ...sessionUser } = newAccount;
      persistUser(sessionUser);
      setUser(sessionUser);

      // Sync profile with Supabase cloud database
      void upsertRemoteProfile(sessionUser);

      return { ok: true };
    } catch (error) {
      console.error("Registration error", error);
      return { ok: false, error: "Failed to create account. Please try again." };
    }
  };

  const login = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: "Please provide both an email address and password." };
      }

      // Check if admin email
      if (
        cleanEmail === "support@frashioncart.co.za" ||
        cleanEmail === "finance@frashioncart.co.za" ||
        cleanEmail === "admin@frashioncart.co.za" ||
        cleanEmail.endsWith("@frashioncart.co.za")
      ) {
        return loginAdmin(cleanEmail, password);
      }

      const accounts = readStoredAccounts();
      const account = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

      if (!account) {
        // When Supabase Auth is configured, authenticate credentials via Supabase before hydrating profile
        const sb = getSupabase();
        if (sb) {
          const { data: authData, error: authErr } = await sb.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (!authErr && authData.user) {
            const remoteProfiles = await fetchRemoteProfiles();
            const remoteUser = remoteProfiles?.find(
              (p) => p.id === authData.user.id || p.email.toLowerCase() === cleanEmail,
            );
            if (remoteUser) {
              persistUser(remoteUser);
              setUser(remoteUser);
              return { ok: true };
            }
          }
        }

        return {
          ok: false,
          error: "No account found with this email address. Please create an account to continue.",
        };
      }

      if (!account.password || account.password !== password) {
        return {
          ok: false,
          error: "Incorrect password. Please verify your credentials and try again.",
        };
      }

      const { password: _, ...sessionUser } = account;
      persistUser(sessionUser);
      setUser(sessionUser);
      return { ok: true };
    } catch (error) {
      console.error("Login error", error);
      return { ok: false, error: "Authentication failed. Please try again." };
    }
  };

  const loginLocally = async (
    options: { sellerIntent?: boolean; role?: Role } = {},
  ): Promise<AuthResult> => {
    try {
      const current = readStoredUser();
      const role =
        options.role ?? (options.sellerIntent ? "customer" : (current?.role ?? "customer"));
      const next: User = current
        ? {
            ...current,
            role,
            pendingSellerOnboarding: Boolean(options.sellerIntent) && !current.sellerApplicationId,
          }
        : {
            id: `usr_${Date.now().toString(36)}`,
            email: role === "admin" ? "admin@frashioncart.co.za" : "shopper@frashioncart.co.za",
            emailVerified: true,
            role,
            firstName: role === "admin" ? "Admin" : "Verified",
            lastName: role === "admin" ? "Staff" : "Customer",
            fullName: role === "admin" ? "Admin Staff" : "Verified Customer",
            phone: null,
            avatarUrl: null,
            isActive: true,
            sellerProfileId: null,
            sellerStatus: null,
            brandStatus: null,
            storeName: null,
            brandPublicId: null,
            sellerApplicationId: null,
            sellerApplicationStatus: null,
            sellerApplicationNumber: null,
            sellerApplicationActionReason: null,
            sellerApplicationRejectionReason: null,
            brandId: null,
            brandName: null,
            brandLocation: null,
            brandTagline: null,
            pendingSellerOnboarding: Boolean(options.sellerIntent),
            addresses: [],
            createdAt: new Date().toISOString(),
          };
      persistUser(next);
      setUser(next);
      return { ok: true };
    } catch (error) {
      console.error("Could not sign in", error);
      return { ok: false, error: "Session could not be initialized in this browser." };
    }
  };

  const loginAdmin = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: "Please provide both an administrator email address and password." };
      }

      let staffList: { email: string; role: Role; fullName: string }[] = [];
      try {
        const storedStaff = localStorage.getItem("frashioncart.admin.staff");
        if (storedStaff) staffList = JSON.parse(storedStaff);
      } catch {
        // fallback
      }

      const isKnownStaff = staffList.find(
        (s) => s.email.toLowerCase() === cleanEmail && s.role !== "customer" && s.role !== "seller",
      );
      const isOfficialAdmin =
        cleanEmail === "support@frashioncart.co.za" ||
        cleanEmail === "admin@frashioncart.co.za" ||
        cleanEmail.endsWith("@frashioncart.co.za");

      if (!isKnownStaff && !isOfficialAdmin) {
        return {
          ok: false,
          error: "Access Denied: The specified email address does not possess administrator privileges.",
        };
      }

      const accounts = readStoredAccounts();
      const matchingAccount = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (matchingAccount) {
        if (!matchingAccount.password || matchingAccount.password !== password) {
          return {
            ok: false,
            error: "Invalid administrator password. Please verify your credentials and try again.",
          };
        }
      } else {
        const sb = getSupabase();
        if (sb) {
          const { error: sbErr } = await sb.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (sbErr) {
            return {
              ok: false,
              error: "Invalid administrator credentials.",
            };
          }
        } else {
          return {
            ok: false,
            error: "Administrator account is not provisioned locally.",
          };
        }
      }

      const role: Role = isKnownStaff ? isKnownStaff.role : "super_admin";
      const fullName = isKnownStaff ? isKnownStaff.fullName : "Chief Operations Executive";

      const adminUser: User = {
        id: `admin-${cleanEmail.replace(/[^a-z0-9]/g, "-")}`,
        email: cleanEmail,
        emailVerified: true,
        role,
        firstName: fullName.split(" ")[0] || "Admin",
        lastName: fullName.split(" ").slice(1).join(" ") || "Executive",
        fullName,
        phone: "+27 11 000 0000",
        avatarUrl: null,
        isActive: true,
        sellerProfileId: null,
        sellerStatus: null,
        brandStatus: null,
        storeName: null,
        brandPublicId: null,
        sellerApplicationId: null,
        sellerApplicationStatus: null,
        sellerApplicationNumber: null,
        sellerApplicationActionReason: null,
        sellerApplicationRejectionReason: null,
        brandId: null,
        brandName: null,
        brandLocation: null,
        brandTagline: null,
        pendingSellerOnboarding: false,
        addresses: [],
        createdAt: new Date().toISOString(),
      };

      persistUser(adminUser);
      setUser(adminUser);

      try {
        const logs = JSON.parse(localStorage.getItem("frashioncart.admin.audit_logs") || "[]");
        const logEntry = {
          id: `aud-${Date.now().toString(36)}`,
          timestamp: new Date().toISOString(),
          actorId: adminUser.id,
          actorEmail: cleanEmail,
          actorName: fullName,
          actorRole: role,
          category: "auth",
          action: "ADMIN_AUTHENTICATION_SUCCESS",
          details: `Administrator ${cleanEmail} authenticated into the FrashionCart Control Center.`,
          ipAddress: "Verified RSA Gateway",
        };
        localStorage.setItem("frashioncart.admin.audit_logs", JSON.stringify([logEntry, ...logs]));
      } catch (logErr) {
        console.error("Audit log error on login", logErr);
      }

      return { ok: true };
    } catch (error) {
      console.error("Admin login error", error);
      return { ok: false, error: "An unexpected authentication error occurred." };
    }
  };

  const refreshUser = async () => {
    const current = readStoredUser();
    if (!current) {
      setUser(null);
      return;
    }
    try {
      const applications = JSON.parse(
        localStorage.getItem(SELLER_APPLICATIONS_KEY) || "{}",
      ) as Record<
        string,
        {
          id: string;
          application_number: string;
          status: string;
          action_required_reason?: string | null;
          rejection_reason?: string | null;
          store_details?: { store_name?: string; brand_name?: string };
        }
      >;
      const application = applications[current.id];
      const isApproved = application?.status === "approved";
      const approvedBrandName =
        application?.store_details?.brand_name ||
        application?.store_details?.store_name ||
        current.brandName ||
        current.storeName ||
        "My Atelier";
      const next: User = application
        ? {
            ...current,
            sellerApplicationId: application.id,
            sellerApplicationStatus: application.status,
            sellerApplicationNumber: application.application_number,
            sellerApplicationActionReason: application.action_required_reason ?? null,
            sellerApplicationRejectionReason: application.rejection_reason ?? null,
            pendingSellerOnboarding: false,
            ...(isApproved
              ? {
                  role: "seller" as Role,
                  sellerStatus: "approved",
                  brandStatus: "approved" as BrandStatus,
                  storeName: approvedBrandName,
                  brandName: approvedBrandName,
                }
              : {}),
          }
        : current;
      persistUser(next);
      setUser(next);

      // Sync with accounts store
      try {
        const accounts = readStoredAccounts();
        const updatedAccounts = accounts.map((acc) =>
          acc.id === next.id ? { ...acc, ...next } : acc,
        );
        persistAccounts(updatedAccounts);
      } catch {}

      // Sync updated state to Supabase
      void upsertRemoteProfile(next);
    } catch (error) {
      console.error("Could not refresh local profile data", error);
      throw error;
    }
  };

  const logout = async () => {
    persistUser(null);
    setUser(null);
  };

  const addAddress = async (address: Omit<Address, "id">) => {
    if (!user) return;
    updateUser((current) => ({
      ...current,
      addresses: [...current.addresses, { ...address, id: crypto.randomUUID() }],
    }));
  };

  const removeAddress = async (id: string) => {
    updateUser((current) => ({
      ...current,
      addresses: current.addresses.filter((address) => address.id !== id),
    }));
  };

  const updateAddress = async (id: string, patch: Partial<Address>) => {
    updateUser((current) => ({
      ...current,
      addresses: current.addresses.map((address) =>
        address.id === id ? { ...address, ...patch, id } : address,
      ),
    }));
  };

  const setDefaultAddress = async (id: string) => {
    updateUser((current) => ({
      ...current,
      addresses: current.addresses.map((address) => ({
        ...address,
        isDefault: address.id === id,
      })),
    }));
  };

  const updateProfile = async (
    patch: Partial<
      Pick<
        User,
        "firstName" | "lastName" | "phone" | "brandName" | "brandLocation" | "brandTagline"
      >
    >,
  ) => {
    updateUser((current) => {
      const next = { ...current, ...patch };
      next.fullName = `${next.firstName} ${next.lastName}`.trim();
      void upsertRemoteProfile(next);
      return next;
    });
  };

  const updatePassword = async (
    newPassword: string,
    currentPassword?: string,
  ): Promise<AuthResult> => {
    if (!user) {
      return { ok: false, error: "You must be signed in to update your password." };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: "New password must be at least 8 characters long." };
    }

    const accounts = readStoredAccounts();
    const accountIdx = accounts.findIndex(
      (a) => a.id === user.id || a.email.toLowerCase() === user.email.toLowerCase(),
    );

    if (accountIdx >= 0) {
      const existing = accounts[accountIdx];
      if (existing.password && currentPassword !== undefined && existing.password !== currentPassword) {
        return { ok: false, error: "Current password is incorrect." };
      }
      const updatedAccounts = accounts.map((acc, idx) =>
        idx === accountIdx ? { ...acc, password: newPassword } : acc,
      );
      persistAccounts(updatedAccounts);
    }

    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    return { ok: true };
  };

  const deleteSellerStorefront: AuthContextType["deleteSellerStorefront"] = async (userId) => {
    const targetId = userId || user?.id;
    if (!targetId) return { ok: false, error: "No user specified." };

    // 1. If targeting currently logged-in user, update current user state
    if (user && user.id === targetId) {
      updateUser((current) => {
        const next: User = {
          ...current,
          role: current.role === "admin" || current.role === "super_admin" ? current.role : "customer",
          sellerStatus: null,
          brandStatus: null,
          storeName: null,
          brandName: null,
          brandLocation: null,
          brandTagline: null,
          brandPublicId: null,
          brandId: null,
          sellerProfileId: null,
          sellerApplicationId: null,
          sellerApplicationStatus: null,
          sellerApplicationNumber: null,
          sellerApplicationActionReason: null,
          sellerApplicationRejectionReason: null,
          pendingSellerOnboarding: false,
        };
        void upsertRemoteProfile(next);
        return next;
      });
    }

    // 2. Update frashioncart.accounts
    try {
      const rawAccounts = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts) as StoredAccount[];
        const updated = accounts.map((acc) => {
          if (acc.id === targetId) {
            const nextAcc: StoredAccount = {
              ...acc,
              role: acc.role === "admin" || acc.role === "super_admin" ? acc.role : "customer",
              sellerStatus: null,
              brandStatus: null,
              storeName: null,
              brandName: null,
              brandLocation: null,
              brandTagline: null,
              brandPublicId: null,
              brandId: null,
              sellerProfileId: null,
              sellerApplicationId: null,
              sellerApplicationStatus: null,
              sellerApplicationNumber: null,
              sellerApplicationActionReason: null,
              sellerApplicationRejectionReason: null,
              pendingSellerOnboarding: false,
            };
            void upsertRemoteProfile(nextAcc);
            return nextAcc;
          }
          return acc;
        });
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(updated));
      }
    } catch (e) {
      console.error("Failed to clean account in localStorage", e);
    }

    // 3. Remove seller application from frashioncart.local.seller-applications
    try {
      const rawApps = localStorage.getItem(SELLER_APPLICATIONS_KEY);
      if (rawApps) {
        const apps = JSON.parse(rawApps) as Record<string, any>;
        let deleted = false;
        for (const [profId, app] of Object.entries(apps)) {
          if (profId === targetId || app.profile_id === targetId || app.id === targetId) {
            delete apps[profId];
            deleted = true;
          }
        }
        if (deleted) {
          localStorage.setItem(SELLER_APPLICATIONS_KEY, JSON.stringify(apps));
        }
      }
    } catch (e) {
      console.error("Failed to delete application in localStorage", e);
    }

    // 4. Remove brand stories for this seller
    try {
      const rawStories = localStorage.getItem("frashioncart.brand_stories");
      if (rawStories) {
        const stories = JSON.parse(rawStories) as any[];
        const remainingStories = stories.filter((s) => s.authorId !== targetId);
        localStorage.setItem("frashioncart.brand_stories", JSON.stringify(remainingStories));
      }
    } catch {}

    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("frashioncart.seller-application-updated"));
      window.dispatchEvent(new Event("frashioncart.storefront-deleted"));
    } catch {}

    return { ok: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        login,
        register,
        loginLocally,
        loginAdmin,
        refreshUser,
        logout,
        addAddress,
        removeAddress,
        updateAddress,
        setDefaultAddress,
        updateProfile,
        updatePassword,
        deleteSellerStorefront,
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
