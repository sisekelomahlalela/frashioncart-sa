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
  bankDetails?: {
    bankName: string;
    branchCode: string;
    accountNumberMasked: string;
    accountHolderName: string;
  } | null;
  createdAt: string;
};

export type StoredAccount = User & {
  password?: string;
  passwordHash?: string;
};

type AuthResult = { ok: true } | { ok: false; error: string };
type AuthContextType = {
  user: User | null;
  ready: boolean;
  sessionToken: string | null;
  getAuthHeaders: () => Record<string, string>;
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
  loginWithGoogle: (options?: { sellerIntent?: boolean; brandName?: string }) => Promise<AuthResult>;
  loginAdmin: (email: string, password: string) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message?: string; error?: string; devResetToken?: string }>;
  confirmPasswordReset: (token: string, newPassword: string) => Promise<AuthResult>;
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
        "firstName" | "lastName" | "phone" | "brandName" | "brandLocation" | "brandTagline" | "avatarUrl" | "bankDetails"
      >
    >,
  ) => Promise<void>;
  updatePassword: (newPassword: string, currentPassword?: string) => Promise<AuthResult>;
  deleteSellerStorefront: (userId?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteCustomerAccount: () => Promise<AuthResult>;
  setAccountActiveStatus: (userId: string, isActive: boolean, sellerStatus?: BrandStatus) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);
const USER_STORAGE_KEY = "frashioncart.local.user";
const ACCOUNTS_STORAGE_KEY = "frashioncart.accounts";
const SELLER_APPLICATIONS_KEY = "frashioncart.local.seller-applications";
const OAUTH_INTENT_KEY = "frashioncart.auth.oauth_intent";
const SESSION_TOKEN_KEY = "frashioncart.session_token";

async function hashLocalPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `sha256$${salt}$${hex}`;
  }
  return `sha256$${salt}$${password.length}`;
}

async function verifyLocalPassword(password: string, account: StoredAccount): Promise<boolean> {
  if (account.passwordHash) {
    const parts = account.passwordHash.split("$");
    if (parts.length === 3 && parts[0] === "sha256") {
      const candidate = await hashLocalPassword(password, parts[1]);
      return candidate === account.passwordHash;
    }
  }
  return Boolean(account.password && account.password === password);
}

export function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem(SESSION_TOKEN_KEY);
    if (token) return { Authorization: `Bearer ${token}` };
  } catch {}
  return {};
}

type OAuthIntentPayload = {
  sellerIntent: boolean;
  brandName?: string;
  createdAt: number;
};

function readOAuthIntent(): OAuthIntentPayload | null {
  try {
    const raw = localStorage.getItem(OAUTH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OAuthIntentPayload>;
    if (typeof parsed.createdAt === "number" && Date.now() - parsed.createdAt > 15 * 60 * 1000) {
      localStorage.removeItem(OAUTH_INTENT_KEY);
      return null;
    }
    return {
      sellerIntent: Boolean(parsed.sellerIntent),
      brandName: typeof parsed.brandName === "string" ? parsed.brandName : "",
      createdAt: parsed.createdAt || Date.now(),
    };
  } catch {
    return null;
  }
}

function splitDisplayName(fullNameRaw: string, email: string): { firstName: string; lastName: string; fullName: string } {
  const clean = fullNameRaw.trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    const firstName = parts[0] || "Account";
    const lastName = parts.slice(1).join(" ") || "Member";
    return { firstName, lastName, fullName: clean };
  }
  const prefix = email.split("@")[0]?.replace(/[._-]+/g, " ").trim() || "FrashionCart";
  const firstName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
  return { firstName, lastName: "Member", fullName: firstName };
}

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
  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem(SESSION_TOKEN_KEY) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    // Ensure accounts store initialized
    readStoredAccounts();
    setUser(readStoredUser());

    let cancelled = false;

    const hydrateOAuthSession = async (
      sbUser: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
        app_metadata?: Record<string, unknown>;
      } | null,
      sbAccessToken?: string | null,
    ) => {
      if (cancelled || !sbUser?.email) {
        if (!cancelled) setReady(true);
        return;
      }

      const cleanEmail = sbUser.email.trim().toLowerCase();
      const storedIntent = readOAuthIntent();
      const urlIntentSeller =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("intent") === "seller";
      const sessionSellerIntent =
        typeof sessionStorage !== "undefined" &&
        sessionStorage.getItem("frashioncart.auth.seller-intent") === "true";

      const wantsSeller = Boolean(
        storedIntent?.sellerIntent || urlIntentSeller || sessionSellerIntent,
      );
      const pendingBrandName = storedIntent?.brandName?.trim() || "";

      try {
        localStorage.removeItem(OAUTH_INTENT_KEY);
      } catch {}

      let exchangeUser: Partial<User> | null = null;
      if (sbAccessToken) {
        try {
          const bridgeResp = await fetch("/api/auth/oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: sbAccessToken,
              sellerIntent: wantsSeller,
              brandName: pendingBrandName || undefined,
            }),
          });
          const bridgeData = (await bridgeResp.json().catch(() => ({}))) as {
            ok?: boolean;
            token?: string;
            user?: Partial<User>;
          };
          if (bridgeResp.ok && bridgeData.ok && bridgeData.token && bridgeData.user?.id) {
            localStorage.setItem(SESSION_TOKEN_KEY, bridgeData.token);
            setSessionToken(bridgeData.token);
            exchangeUser = bridgeData.user;
          } else if (bridgeResp.status === 401 || bridgeResp.status === 403) {
            localStorage.removeItem(SESSION_TOKEN_KEY);
            setSessionToken(null);
            persistUser(null);
            setUser(null);
            if (!cancelled) setReady(true);
            return;
          }
        } catch {
          if (import.meta.env.PROD) {
            if (!cancelled) setReady(true);
            return;
          }
        }
      }

      const remote = await fetchRemoteProfiles();
      if (cancelled) return;

      const local = readStoredAccounts();
      const merged = [...local];
      if (remote && remote.length > 0) {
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

      const existing = merged.find(
        (acc) => acc.id === sbUser.id || acc.email.toLowerCase() === cleanEmail,
      );

      const meta = sbUser.user_metadata || {};
      const avatarFromGoogle =
        (typeof meta.avatar_url === "string" && meta.avatar_url) ||
        (typeof meta.picture === "string" && meta.picture) ||
        null;
      const metaFullName =
        (typeof meta.full_name === "string" && meta.full_name) ||
        (typeof meta.name === "string" && meta.name) ||
        [meta.given_name, meta.family_name].filter((v) => typeof v === "string" && v).join(" ");
      const parsedName = splitDisplayName(metaFullName, cleanEmail);

      let hydratedUser: User;
      if (existing) {
        const { password: _, ...withoutPassword } = existing;
        const alreadySellerOrApplied =
          withoutPassword.role === "seller" ||
          withoutPassword.role === "admin" ||
          withoutPassword.role === "super_admin" ||
          Boolean(withoutPassword.sellerApplicationId);
        hydratedUser = {
          ...withoutPassword,
          id: exchangeUser?.id || withoutPassword.id,
          role: (exchangeUser?.role as Role) || withoutPassword.role,
          emailVerified: true,
          isActive: exchangeUser?.isActive !== false,
          avatarUrl: withoutPassword.avatarUrl || avatarFromGoogle,
          pendingSellerOnboarding:
            withoutPassword.pendingSellerOnboarding ||
            (wantsSeller && !alreadySellerOrApplied),
          sellerStatus: exchangeUser?.sellerStatus ?? withoutPassword.sellerStatus ?? null,
          brandStatus:
            (exchangeUser?.sellerStatus as BrandStatus) ||
            withoutPassword.brandStatus ||
            (wantsSeller && !alreadySellerOrApplied ? "pending" : null),
          brandName: exchangeUser?.brandName || withoutPassword.brandName || pendingBrandName || null,
          storeName:
            exchangeUser?.brandName ||
            withoutPassword.storeName ||
            withoutPassword.brandName ||
            pendingBrandName ||
            null,
        };
      } else {
        const authRole = (exchangeUser?.role as Role) || "customer";
        hydratedUser = {
          id: exchangeUser?.id || sbUser.id,
          email: cleanEmail,
          emailVerified: true,
          role: authRole,
          firstName:
            exchangeUser?.firstName ||
            (typeof meta.given_name === "string" && meta.given_name.trim()) ||
            parsedName.firstName,
          lastName:
            exchangeUser?.lastName ||
            (typeof meta.family_name === "string" && meta.family_name.trim()) ||
            parsedName.lastName,
          fullName: exchangeUser?.fullName || parsedName.fullName,
          phone: null,
          avatarUrl: avatarFromGoogle,
          isActive: exchangeUser?.isActive !== false,
          sellerProfileId: null,
          sellerStatus: exchangeUser?.sellerStatus ?? null,
          brandStatus:
            (exchangeUser?.sellerStatus as BrandStatus) || (wantsSeller ? "pending" : null),
          storeName: exchangeUser?.brandName || pendingBrandName || null,
          brandPublicId: null,
          sellerApplicationId: null,
          sellerApplicationStatus: null,
          sellerApplicationNumber: null,
          sellerApplicationActionReason: null,
          sellerApplicationRejectionReason: null,
          brandId: null,
          brandName: exchangeUser?.brandName || pendingBrandName || null,
          brandLocation: null,
          brandTagline: null,
          pendingSellerOnboarding: wantsSeller && authRole === "customer",
          addresses: [],
          createdAt: exchangeUser?.createdAt || new Date().toISOString(),
        };
      }

      const nextAccounts = existing
        ? merged.map((acc) =>
            acc.id === existing.id || acc.email.toLowerCase() === cleanEmail
              ? { ...acc, ...hydratedUser }
              : acc,
          )
        : [...merged, hydratedUser];
      persistAccounts(nextAccounts);
      persistUser(hydratedUser);
      setUser(hydratedUser);
      setReady(true);
      void upsertRemoteProfile(hydratedUser);
    };

    const sb = getSupabase();
    if (sb) {
      void sb.auth.getSession().then(({ data }) => {
        if (data.session?.user) {
          void hydrateOAuthSession(data.session.user, data.session.access_token);
        } else {
          // Sync existing email/password server session cookie even when Supabase client exists
          void fetch("/api/auth/session", { headers: { Accept: "application/json" } })
            .then(async (res) => {
              if (!res.ok) return;
              const sData = (await res.json().catch(() => ({}))) as {
                authenticated?: boolean;
                user?: Partial<User>;
              };
              if (sData.authenticated && sData.user?.id && !cancelled) {
                const su = sData.user;
                const clearedSeller =
                  su.role === "customer" && !su.sellerStatus && !su.brandName;
                setUser((prev) => {
                  const synced: User = {
                    ...(prev || ({} as User)),
                    id: su.id!,
                    email: su.email || prev?.email || "",
                    emailVerified: true,
                    role: (su.role as Role) || prev?.role || "customer",
                    firstName: su.firstName || prev?.firstName || "",
                    lastName: su.lastName || prev?.lastName || "",
                    fullName: su.fullName || prev?.fullName || null,
                    isActive: su.isActive !== false,
                    sellerStatus: "sellerStatus" in su ? (su.sellerStatus ?? null) : (prev?.sellerStatus ?? null),
                    brandStatus: clearedSeller
                      ? null
                      : ("sellerStatus" in su ? ((su.sellerStatus as BrandStatus) ?? null) : (prev?.brandStatus ?? null)),
                    brandName: "brandName" in su ? (su.brandName ?? null) : (prev?.brandName ?? null),
                    storeName: "brandName" in su ? (su.brandName ?? null) : (prev?.storeName ?? null),
                    ...(clearedSeller
                      ? {
                          brandSlug: undefined,
                          brandPublicId: null,
                          sellerProfileId: null,
                          sellerApplicationId: null,
                          sellerApplicationStatus: null,
                          sellerApplicationNumber: null,
                          sellerApplicationActionReason: null,
                          sellerApplicationRejectionReason: null,
                          brandId: null,
                          brandLocation: null,
                          brandTagline: null,
                          pendingSellerOnboarding: false,
                          bankDetails: null,
                        }
                      : {}),
                  };
                  persistUser(synced);
                  return synced;
                });
              }
            })
            .catch(() => undefined);
          void fetchRemoteProfiles().then((remote) => {
            if (!cancelled && remote && remote.length > 0) {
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
          if (!cancelled) setReady(true);
        }
      });

      const {
        data: { subscription },
      } = sb.auth.onAuthStateChange((event, session) => {
        if ((event === "SIGNED_IN" || event === "USER_UPDATED") && session?.user) {
          void hydrateOAuthSession(session.user, session.access_token);
        }
      });

      const handleStorage = () => {
        setUser(readStoredUser());
      };
      window.addEventListener("storage", handleStorage);
      return () => {
        cancelled = true;
        subscription.unsubscribe();
        window.removeEventListener("storage", handleStorage);
      };
    }

    setReady(true);
    // Sync server HttpOnly cookie / bearer session cleanly
    void fetch("/api/auth/session", { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          user?: Partial<User>;
        };
        if (data.authenticated && data.user?.id && !cancelled) {
          const u = data.user;
          const clearedSeller = u.role === "customer" && !u.sellerStatus && !u.brandName;
          setUser((prev) => {
            const hydrated: User = {
              id: u.id!,
              email: u.email || prev?.email || "",
              emailVerified: true,
              role: (u.role as Role) || prev?.role || "customer",
              firstName: u.firstName || prev?.firstName || "",
              lastName: u.lastName || prev?.lastName || "",
              fullName: u.fullName || prev?.fullName || null,
              phone: u.phone ?? prev?.phone ?? null,
              avatarUrl: prev?.avatarUrl ?? null,
              isActive: u.isActive !== false,
              sellerProfileId: clearedSeller ? null : (prev?.sellerProfileId ?? null),
              sellerStatus: "sellerStatus" in u ? (u.sellerStatus ?? null) : (prev?.sellerStatus ?? null),
              brandStatus: clearedSeller
                ? null
                : ("sellerStatus" in u ? ((u.sellerStatus as BrandStatus) ?? null) : (prev?.brandStatus ?? null)),
              storeName: "brandName" in u ? (u.brandName ?? null) : (prev?.storeName ?? null),
              brandPublicId: clearedSeller ? null : (prev?.brandPublicId ?? null),
              sellerApplicationId: clearedSeller ? null : (prev?.sellerApplicationId ?? null),
              sellerApplicationStatus: clearedSeller ? null : (prev?.sellerApplicationStatus ?? null),
              sellerApplicationNumber: clearedSeller ? null : (prev?.sellerApplicationNumber ?? null),
              sellerApplicationActionReason: clearedSeller ? null : (prev?.sellerApplicationActionReason ?? null),
              sellerApplicationRejectionReason: clearedSeller ? null : (prev?.sellerApplicationRejectionReason ?? null),
              brandId: clearedSeller ? null : (prev?.brandId ?? null),
              brandName: "brandName" in u ? (u.brandName ?? null) : (prev?.brandName ?? null),
              brandLocation: clearedSeller ? null : (prev?.brandLocation ?? null),
              brandTagline: clearedSeller ? null : (prev?.brandTagline ?? null),
              pendingSellerOnboarding: clearedSeller ? false : (prev?.pendingSellerOnboarding ?? false),
              addresses: prev?.addresses ?? [],
              bankDetails: clearedSeller ? null : ("bankDetails" in u ? (u.bankDetails ?? null) : (prev?.bankDetails ?? null)),
              createdAt: u.createdAt || prev?.createdAt || new Date().toISOString(),
            };
            persistUser(hydrated);
            return hydrated;
          });
        }
      })
      .catch(() => undefined);

    const handleStorage = () => {
      setUser(readStoredUser());
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", handleStorage);
    };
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
      if (!data.password || data.password.length < 8) {
        return { ok: false, error: "Password must be at least 8 characters long." };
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

      // Register with backend API for authoritative session issuance
      let serverId: string | undefined;
      try {
        const apiResp = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const apiData = (await apiResp.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          token?: string;
          user?: { id?: string };
        };
        if (apiResp.status >= 400 && apiResp.status < 500 && apiData.error) {
          return { ok: false, error: apiData.error };
        }
        if (apiData.ok && apiData.token) {
          localStorage.setItem(SESSION_TOKEN_KEY, apiData.token);
          setSessionToken(apiData.token);
          serverId = apiData.user?.id;
        }
      } catch {
        // Continue if offline in browser unit env
      }

      const id =
        serverId || `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const fullName = `${data.firstName.trim()} ${data.lastName.trim()}`.trim();
      const brandName = data.brandName?.trim() || null;
      const passwordHash = await hashLocalPassword(data.password);

      const newAccount: StoredAccount = {
        id,
        email: cleanEmail,
        emailVerified: true,
        role: "customer", // Promoted to seller only after admin approval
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
        passwordHash,
      };

      persistAccounts([...existingAccounts, newAccount]);

      const { password: _p, passwordHash: _ph, ...sessionUser } = newAccount;
      persistUser(sessionUser);
      setUser(sessionUser);

      // Also enroll Supabase Auth user when configured so multi-device login & password reset work
      const sb = getSupabase();
      if (sb) {
        void sb.auth.signUp({
          email: cleanEmail,
          password: data.password,
          options: { data: { full_name: fullName } },
        });
      }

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

      if (
        cleanEmail === "support@frashioncart.co.za" ||
        cleanEmail === "finance@frashioncart.co.za" ||
        cleanEmail === "admin@frashioncart.co.za" ||
        cleanEmail.endsWith("@frashioncart.co.za")
      ) {
        return loginAdmin(cleanEmail, password);
      }

      // Authenticate against authoritative backend server API
      try {
        const apiResp = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const apiData = (await apiResp.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          token?: string;
          user?: Partial<User>;
        };
        if (apiResp.status >= 400) {
          return {
            ok: false,
            error: apiData.error || "Invalid email or password.",
          };
        }
        if (apiData.ok && apiData.token && apiData.user?.id) {
          localStorage.setItem(SESSION_TOKEN_KEY, apiData.token);
          setSessionToken(apiData.token);
          const localMatch = readStoredAccounts().find(
            (a) => a.id === apiData.user?.id || a.email.toLowerCase() === cleanEmail,
          );
          const mergedUser: User = {
            ...(localMatch || ({} as User)),
            id: apiData.user.id,
            email: apiData.user.email || cleanEmail,
            emailVerified: true,
            role: (apiData.user.role as Role) || "customer",
            firstName: apiData.user.firstName || localMatch?.firstName || "",
            lastName: apiData.user.lastName || localMatch?.lastName || "",
            fullName:
              apiData.user.fullName ||
              `${apiData.user.firstName || ""} ${apiData.user.lastName || ""}`.trim(),
            phone: apiData.user.phone ?? localMatch?.phone ?? null,
            avatarUrl: localMatch?.avatarUrl ?? null,
            isActive: apiData.user.isActive !== false,
            sellerProfileId: localMatch?.sellerProfileId ?? null,
            sellerStatus: apiData.user.sellerStatus ?? localMatch?.sellerStatus ?? null,
            brandStatus:
              (apiData.user.sellerStatus as BrandStatus) ?? localMatch?.brandStatus ?? null,
            storeName: apiData.user.brandName ?? localMatch?.storeName ?? null,
            brandPublicId: localMatch?.brandPublicId ?? null,
            sellerApplicationId: localMatch?.sellerApplicationId ?? null,
            sellerApplicationStatus: localMatch?.sellerApplicationStatus ?? null,
            sellerApplicationNumber: localMatch?.sellerApplicationNumber ?? null,
            sellerApplicationActionReason: localMatch?.sellerApplicationActionReason ?? null,
            sellerApplicationRejectionReason: localMatch?.sellerApplicationRejectionReason ?? null,
            brandId: localMatch?.brandId ?? null,
            brandName: apiData.user.brandName ?? localMatch?.brandName ?? null,
            brandLocation: localMatch?.brandLocation ?? null,
            brandTagline: localMatch?.brandTagline ?? null,
            pendingSellerOnboarding: localMatch?.pendingSellerOnboarding ?? false,
            addresses: localMatch?.addresses ?? [],
            bankDetails: apiData.user.bankDetails ?? localMatch?.bankDetails ?? null,
            createdAt: apiData.user.createdAt || localMatch?.createdAt || new Date().toISOString(),
          };
          persistUser(mergedUser);
          setUser(mergedUser);
          return { ok: true };
        }
      } catch {
        if (import.meta.env.PROD) {
          return {
            ok: false,
            error: "Authentication service unavailable. Please retry in a moment.",
          };
        }
      }

      if (import.meta.env.PROD) {
        return {
          ok: false,
          error: "Authentication requires server verification in production.",
        };
      }

      const accounts = readStoredAccounts();
      const account = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

      if (!account) {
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
              if (!remoteUser.isActive) {
                return { ok: false, error: "This account has been suspended or deactivated." };
              }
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

      if (account.isActive === false) {
        return {
          ok: false,
          error: "This account has been suspended or deactivated. Contact support@frashioncart.co.za.",
        };
      }

      const validPassword = await verifyLocalPassword(password, account);
      if (!validPassword) {
        return {
          ok: false,
          error: "Incorrect password. Please verify your credentials and try again.",
        };
      }

      const { password: _p, passwordHash: _ph, ...sessionUser } = account;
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
    if (import.meta.env.PROD) {
      return {
        ok: false,
        error: "Passwordless local fallback authentication is disabled in production.",
      };
    }
    try {
      const current = readStoredUser();
      // Security: Never allow client-side helper to mint admin/super_admin privileges!
      const requestedRole = options.role === "admin" || options.role === "super_admin" ? "customer" : options.role;
      const role = requestedRole ?? (options.sellerIntent ? "customer" : (current?.role ?? "customer"));
      const next: User = current
        ? {
            ...current,
            role: current.role === "admin" || current.role === "super_admin" ? current.role : role,
            pendingSellerOnboarding: Boolean(options.sellerIntent) && !current.sellerApplicationId,
          }
        : {
            id: `usr_${Date.now().toString(36)}`,
            email: "shopper@frashioncart.co.za",
            emailVerified: true,
            role: "customer",
            firstName: "Verified",
            lastName: "Customer",
            fullName: "Verified Customer",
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

  const loginWithGoogle: AuthContextType["loginWithGoogle"] = async (options = {}) => {
    const sb = getSupabase();
    if (!sb) {
      return {
        ok: false,
        error: "Google sign-in is not configured yet. Please use email and password.",
      };
    }

    try {
      const sellerIntent = Boolean(options.sellerIntent);
      const intentPayload: OAuthIntentPayload = {
        sellerIntent,
        brandName: options.brandName?.trim() || "",
        createdAt: Date.now(),
      };
      localStorage.setItem(OAUTH_INTENT_KEY, JSON.stringify(intentPayload));
      if (sellerIntent) {
        sessionStorage.setItem("frashioncart.auth.seller-intent", "true");
      } else {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      }

      const redirectTo = `${window.location.origin}/login${sellerIntent ? "?intent=seller" : ""}`;
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        localStorage.removeItem(OAUTH_INTENT_KEY);
        return { ok: false, error: error.message };
      }

      return { ok: true };
    } catch (error) {
      localStorage.removeItem(OAUTH_INTENT_KEY);
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Could not start Google sign-in.",
      };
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

      let serverRole: Role | undefined;
      let serverFullName: string | undefined;
      let serverVerified = false;

      try {
        const resp = await fetch("/api/auth/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          token?: string;
          user?: { role?: Role; fullName?: string };
        };
        if (resp.ok && data.ok && data.token) {
          localStorage.setItem(SESSION_TOKEN_KEY, data.token);
          setSessionToken(data.token);
          serverVerified = true;
          serverRole = data.user?.role;
          serverFullName = data.user?.fullName;
        } else if (resp.status === 401 || resp.status === 403 || resp.status === 429) {
          return { ok: false, error: data.error || "Invalid administrator credentials." };
        }
      } catch {
        // Check Supabase Auth fallback if server route is unavailable
      }

      if (!serverVerified) {
        const sb = getSupabase();
        if (sb) {
          const { error: sbErr } = await sb.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (sbErr) {
            return { ok: false, error: "Invalid administrator credentials." };
          }
        } else {
          return {
            ok: false,
            error: "Administrator authentication failed. Ensure server session is reachable.",
          };
        }
      }

      const role: Role = serverRole || (isKnownStaff ? isKnownStaff.role : "super_admin");
      const fullName = serverFullName || (isKnownStaff ? isKnownStaff.fullName : "Chief Operations Executive");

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
      let next: User = { ...current };
      let serverSynced = false;

      if (typeof fetch === "function") {
        try {
          const authHeaders = getAuthHeaders();
          const [sessResp, appResp] = await Promise.all([
            fetch("/api/auth/session", { headers: { Accept: "application/json", ...authHeaders } }),
            fetch("/api/seller-applications", { headers: { Accept: "application/json", ...authHeaders } }),
          ]);

          if (appResp.ok) {
            const appData = (await appResp.json().catch(() => ({}))) as {
              ok?: boolean;
              applications?: Array<Record<string, any>>;
            };
            if (appData.ok && Array.isArray(appData.applications)) {
              const appsMap = JSON.parse(localStorage.getItem(SELLER_APPLICATIONS_KEY) || "{}") as Record<
                string,
                any
              >;
              const mine = appData.applications.find((a) => a.userId === current.id);
              if (!mine) {
                if (appsMap[current.id]) {
                  delete appsMap[current.id];
                  localStorage.setItem(SELLER_APPLICATIONS_KEY, JSON.stringify(appsMap));
                }
              } else {
                appsMap[current.id] = {
                  ...(appsMap[current.id] || {}),
                  id: mine.id,
                  profile_id: mine.userId,
                  application_number: mine.applicationNumber,
                  status: mine.status,
                  seller_type: mine.sellerType || "individual",
                  country: mine.country || "South Africa",
                  personal_details: mine.personalDetails || {},
                  business_details: mine.businessDetails || {},
                  store_details: mine.storeDetails || {},
                  action_required_reason: mine.actionRequiredReason ?? null,
                  rejection_reason: mine.rejectionReason ?? null,
                  submitted_at: mine.submittedAt ?? null,
                  created_at: mine.createdAt || new Date().toISOString(),
                  updated_at: mine.updatedAt || new Date().toISOString(),
                };
                localStorage.setItem(SELLER_APPLICATIONS_KEY, JSON.stringify(appsMap));
              }
            }
          }

          if (sessResp.ok) {
            const sessData = (await sessResp.json().catch(() => ({}))) as {
              authenticated?: boolean;
              user?: Partial<User>;
            };
            if (sessData.authenticated && sessData.user?.id) {
              const su = sessData.user;
              const clearedSeller =
                su.role === "customer" && !su.sellerStatus && !su.brandName;
              serverSynced = true;
              next = {
                ...next,
                id: su.id!,
                email: su.email || next.email,
                role: (su.role as Role) || next.role,
                firstName: su.firstName || next.firstName,
                lastName: su.lastName || next.lastName,
                fullName: su.fullName || next.fullName,
                isActive: su.isActive !== false,
                sellerStatus: "sellerStatus" in su ? (su.sellerStatus ?? null) : next.sellerStatus,
                brandStatus: clearedSeller
                  ? null
                  : ("sellerStatus" in su ? ((su.sellerStatus as BrandStatus) ?? null) : next.brandStatus),
                brandName: "brandName" in su ? (su.brandName ?? null) : next.brandName,
                storeName: "brandName" in su ? (su.brandName ?? null) : next.storeName,
                ...(clearedSeller
                  ? {
                      brandPublicId: null,
                      sellerProfileId: null,
                      sellerApplicationId: null,
                      sellerApplicationStatus: null,
                      sellerApplicationNumber: null,
                      sellerApplicationActionReason: null,
                      sellerApplicationRejectionReason: null,
                      brandId: null,
                      brandLocation: null,
                      brandTagline: null,
                      pendingSellerOnboarding: false,
                      bankDetails: null,
                    }
                  : {}),
              };
            }
          }
        } catch {
          // Offline / unit test harness falls back to local sync below
        }
      }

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
      const application = applications[next.id];
      const isApproved = application?.status === "approved";
      const approvedBrandName =
        application?.store_details?.brand_name ||
        application?.store_details?.store_name ||
        next.brandName ||
        next.storeName ||
        "My Atelier";
      if (application) {
        next = {
          ...next,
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
        };
      } else if (serverSynced && next.role === "customer" && !next.sellerStatus && !next.brandName) {
        next = {
          ...next,
          sellerApplicationId: null,
          sellerApplicationStatus: null,
          sellerApplicationNumber: null,
          sellerApplicationActionReason: null,
          sellerApplicationRejectionReason: null,
          brandStatus: null,
          storeName: null,
          brandName: null,
          pendingSellerOnboarding: false,
        };
      }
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
    try {
      const token = sessionToken || localStorage.getItem(SESSION_TOKEN_KEY);
      localStorage.removeItem(OAUTH_INTENT_KEY);
      localStorage.removeItem(SESSION_TOKEN_KEY);
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }).catch(() => undefined);
    } catch {}
    setSessionToken(null);
    persistUser(null);
    setUser(null);
    const sb = getSupabase();
    if (sb) {
      await sb.auth.signOut().catch(() => undefined);
    }
  };

  const requestPasswordReset: AuthContextType["requestPasswordReset"] = async (email) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const sb = getSupabase();
    if (sb) {
      await sb.auth.resetPasswordForEmail(clean, {
        redirectTo: `${window.location.origin}/login`,
      });
    }
    try {
      const resp = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        devResetToken?: string;
      };
      return {
        ok: true,
        message:
          data.message ||
          "If an account matches that email, password recovery instructions have been sent.",
        devResetToken: data.devResetToken,
      };
    } catch {
      return {
        ok: true,
        message:
          "If an account matches that email, password recovery instructions have been sent.",
      };
    }
  };

  const confirmPasswordReset: AuthContextType["confirmPasswordReset"] = async (
    token,
    newPassword,
  ) => {
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: "New password must be at least 8 characters long." };
    }
    try {
      const resp = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        return { ok: false, error: data.error || "Invalid or expired reset token." };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not complete password reset." };
    }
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
        "firstName" | "lastName" | "phone" | "brandName" | "brandLocation" | "brandTagline" | "avatarUrl" | "bankDetails"
      >
    >,
  ) => {
    updateUser((current) => {
      const next = { ...current, ...patch };
      next.fullName = `${next.firstName} ${next.lastName}`.trim();
      if (patch.brandName !== undefined) next.storeName = patch.brandName;
      try {
        const accounts = readStoredAccounts();
        persistAccounts(accounts.map((a) => (a.id === current.id ? { ...a, ...next } : a)));
      } catch {}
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
      if (currentPassword !== undefined && !(await verifyLocalPassword(currentPassword, existing))) {
        return { ok: false, error: "Current password is incorrect." };
      }
      const nextHash = await hashLocalPassword(newPassword);
      const updatedAccounts = accounts.map((acc, idx) =>
        idx === accountIdx ? { ...acc, password: undefined, passwordHash: nextHash } : acc,
      );
      persistAccounts(updatedAccounts);
    }

    try {
      await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ currentPassword: currentPassword || "", newPassword }),
      });
    } catch {}

    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    return { ok: true };
  };

  const deleteCustomerAccount = async (): Promise<AuthResult> => {
    if (!user) return { ok: false, error: "Not signed in." };
    if (user.role === "admin" || user.role === "super_admin") {
      return { ok: false, error: "Administrator governance accounts cannot be deleted via self-service." };
    }

    try {
      await fetch("/api/account", {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
      }).catch(() => undefined);

      // Anonymize PII in local accounts & remote profile while preserving statutory order history
      const accounts = readStoredAccounts();
      const updatedAccounts = accounts.map((acc) => {
        if (acc.id !== user.id && acc.email.toLowerCase() !== user.email.toLowerCase()) return acc;
        const redacted: StoredAccount = {
          ...acc,
          email: `deleted+${acc.id}@redacted.frashioncart.local`,
          firstName: "Deleted",
          lastName: "Account",
          fullName: "Deleted Account",
          phone: null,
          avatarUrl: null,
          addresses: [],
          isActive: false,
          password: undefined,
          passwordHash: undefined,
        };
        void upsertRemoteProfile(redacted);
        return redacted;
      });
      persistAccounts(updatedAccounts);

      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(SESSION_TOKEN_KEY);
      localStorage.removeItem("frashioncart.local.wishlist");
      localStorage.removeItem("frashioncart.wishlist");
      localStorage.removeItem("frashioncart.cart");
      localStorage.removeItem("frashioncart.saved");
      localStorage.removeItem("frashioncart.saved_cards");
      sessionStorage.clear();
      await logout();
      return { ok: true };
    } catch {
      return { ok: false, error: "Failed to delete account." };
    }
  };

  const setAccountActiveStatus = async (
    userId: string,
    isActive: boolean,
    sellerStatus?: BrandStatus,
  ) => {
    const accounts = readStoredAccounts();
    const updated = accounts.map((acc) => {
      if (acc.id !== userId && acc.email.toLowerCase() !== userId.toLowerCase()) return acc;
      const next: StoredAccount = {
        ...acc,
        isActive,
        ...(sellerStatus ? { sellerStatus, brandStatus: sellerStatus } : {}),
      };
      void upsertRemoteProfile(next);
      return next;
    });
    persistAccounts(updated);
    if (user && (user.id === userId || user.email.toLowerCase() === userId.toLowerCase()) && !isActive) {
      await logout();
    }
  };

  const getAuthHeaders = useCallback(
    (): Record<string, string> =>
      sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
    [sessionToken],
  );

  const deleteSellerStorefront: AuthContextType["deleteSellerStorefront"] = async (userId) => {
    const targetId = userId || user?.id;
    if (!targetId) return { ok: false, error: "No storefront or user specified." };

    let resolvedUserId = targetId;
    const deletedAppIds = new Set<string>([targetId]);

    if (typeof fetch === "function") {
      try {
        const isSelfDelete =
          Boolean(user && user.id === targetId && user.role !== "admin" && user.role !== "super_admin");
        const endpoint = isSelfDelete
          ? "/api/seller/storefront"
          : `/api/admin/sellers/${encodeURIComponent(targetId)}`;
        const resp = await fetch(endpoint, {
          method: "DELETE",
          headers: { Accept: "application/json", ...getAuthHeaders() },
        });
        const apiData = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          deletedUserId?: string;
          deletedApplicationIds?: string[];
        };
        if (resp.status >= 400) {
          return { ok: false, error: apiData.error || "Failed to delete storefront on server." };
        }
        if (apiData.deletedUserId) resolvedUserId = apiData.deletedUserId;
        if (Array.isArray(apiData.deletedApplicationIds)) {
          for (const appId of apiData.deletedApplicationIds) {
            if (appId) deletedAppIds.add(appId);
          }
        }
      } catch {
        if (import.meta.env.PROD) {
          return { ok: false, error: "Could not reach server to delete storefront." };
        }
      }
    }

    // 1. If targeting currently logged-in user, update current user state
    if (user && (user.id === resolvedUserId || user.id === targetId)) {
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
          bankDetails: null,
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
          if (
            acc.id === resolvedUserId ||
            acc.id === targetId ||
            (acc.sellerApplicationId && deletedAppIds.has(acc.sellerApplicationId))
          ) {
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
              bankDetails: null,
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
          if (
            profId === resolvedUserId ||
            profId === targetId ||
            app.profile_id === resolvedUserId ||
            app.profile_id === targetId ||
            deletedAppIds.has(app.id)
          ) {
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
        const remainingStories = stories.filter(
          (s) => s.authorId !== resolvedUserId && s.authorId !== targetId,
        );
        localStorage.setItem("frashioncart.brand_stories", JSON.stringify(remainingStories));
      }
    } catch {}

    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("frashioncart.seller-application-updated"));
      window.dispatchEvent(new Event("frashioncart.governance-updated"));
      window.dispatchEvent(
        new CustomEvent("frashioncart.storefront-deleted", {
          detail: { userId: resolvedUserId, targetId },
        }),
      );
    } catch {}

    return { ok: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        sessionToken,
        getAuthHeaders,
        login,
        register,
        loginLocally,
        loginWithGoogle,
        loginAdmin,
        requestPasswordReset,
        confirmPasswordReset,
        refreshUser,
        logout,
        addAddress,
        removeAddress,
        updateAddress,
        setDefaultAddress,
        updateProfile,
        updatePassword,
        deleteSellerStorefront,
        deleteCustomerAccount,
        setAccountActiveStatus,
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
