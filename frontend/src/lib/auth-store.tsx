import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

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

type AuthResult = { ok: true } | { ok: false; error: string };
type AuthContextType = {
  user: User | null;
  ready: boolean;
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
};

const AuthContext = createContext<AuthContextType | null>(null);
const USER_STORAGE_KEY = "frashioncart.local.user";
const SELLER_APPLICATIONS_KEY = "frashioncart.local.seller-applications";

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
    setUser(readStoredUser());
    setReady(true);
  }, []);

  const updateUser = useCallback((update: (current: User) => User) => {
    setUser((current) => {
      if (!current) return current;
      const next = update(current);
      persistUser(next);
      return next;
    });
  }, []);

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
            id: "local-demo-user",
            email: role === "admin" ? "admin@frashioncart.local" : "demo@frashioncart.local",
            emailVerified: false,
            role,
            firstName: role === "admin" ? "Local" : "Demo",
            lastName: role === "admin" ? "Admin" : "Customer",
            fullName: role === "admin" ? "Local Admin" : "Demo Customer",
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
      console.error("Could not create the local demo profile", error);
      return { ok: false, error: "The local profile could not be saved in this browser." };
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

      if (password.length < 6) {
        return {
          ok: false,
          error: "Invalid credentials: Password must be at least 6 characters.",
        };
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
        }
      >;
      const application = applications[current.id];
      const next = application
        ? {
            ...current,
            sellerApplicationId: application.id,
            sellerApplicationStatus: application.status,
            sellerApplicationNumber: application.application_number,
            sellerApplicationActionReason: application.action_required_reason ?? null,
            sellerApplicationRejectionReason: application.rejection_reason ?? null,
            pendingSellerOnboarding: false,
          }
        : current;
      persistUser(next);
      setUser(next);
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
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        loginLocally,
        loginAdmin,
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
