import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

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
  role: Role;
  firstName: string;
  lastName: string;
  phone?: string;
  brandName?: string;
  brandTagline?: string;
  brandLocation?: string;
  brandId?: string;
  brandStatus?: BrandStatus;
  addresses: Address[];
  createdAt: string;
};

type SignupData = Omit<User, "id" | "addresses" | "createdAt" | "brandId" | "brandStatus"> & {
  password: string;
};
type AuthResult = { ok: true; needsEmailConfirmation?: boolean } | { ok: false; error: string };
type AuthContextType = {
  user: User | null;
  ready: boolean;
  users: User[];
  signup: (data: SignupData) => Promise<AuthResult>;
  login: (identifier: string, password: string) => Promise<AuthResult>;
  loginWithGoogle: () => Promise<AuthResult>;
  logout: () => Promise<void>;
  addAddress: (address: Omit<Address, "id">) => Promise<void>;
  removeAddress: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<User>) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);
const SAFE_AUTH_ERROR = "We couldn't complete that request. Check your details and try again.";
const LOCAL_USERS_KEY = "frashioncart.auth.users";
const LOCAL_SESSION_KEY = "frashioncart.auth.session";
type LocalUser = User & { password: string };

function readLocalUsers(): LocalUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalUser[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: LocalUser[]) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

function readLocalSession(): User | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function writeLocalSession(nextUser: User | null) {
  if (nextUser) localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(nextUser));
  else localStorage.removeItem(LOCAL_SESSION_KEY);
}

function splitName(fullName: string | null, metadata: Record<string, unknown>) {
  const parts = fullName?.trim().split(/\s+/) ?? [];
  return {
    firstName: String(metadata.first_name ?? parts[0] ?? ""),
    lastName: String(metadata.last_name ?? parts.slice(1).join(" ")),
  };
}

async function readUser(authUser: SupabaseUser): Promise<User> {
  const supabase = getSupabaseClient();
  const [{ data: profile }, { data: seller }, { data: addresses }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
    supabase.from("brands").select("*").eq("owner_id", authUser.id).maybeSingle(),
    supabase.from("addresses").select("*").eq("profile_id", authUser.id),
  ]);
  const name = splitName(profile?.full_name ?? null, authUser.user_metadata);
  const role: Role =
    profile?.role === "brand" || profile?.role === "seller"
      ? "brand"
      : profile?.role === "admin" || profile?.role === "super_admin"
        ? "admin"
        : "customer";
  return {
    id: authUser.id,
    email: authUser.email ?? profile?.email ?? "",
    role,
    firstName: name.firstName,
    lastName: name.lastName,
    phone: profile?.phone ?? undefined,
    brandName: seller?.name ?? undefined,
    brandTagline: seller?.description ?? undefined,
    brandLocation: seller?.country ?? "South Africa",
    brandId: seller?.brand_id ?? undefined,
    brandStatus: seller?.status as BrandStatus | undefined,
    addresses: (addresses ?? []).map((address) => ({
      id: address.id,
      label: address.label ?? "Home",
      fullName: address.full_name,
      street: address.street,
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

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setUser(readLocalSession());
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
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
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
      const email = data.email.trim().toLowerCase();
      const users = readLocalUsers();
      if (users.some((existing) => existing.email === email)) {
        return { ok: false, error: "An account with this email already exists." };
      }
      const nextUser: User = {
        id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        email,
        role: data.role,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        phone: data.phone,
        brandName: data.brandName,
        brandTagline: data.brandTagline,
        brandLocation: data.brandLocation,
        brandId:
          data.role === "brand"
            ? `FC-BR-${Math.random().toString(36).slice(2, 14).toUpperCase()}`
            : undefined,
        brandStatus: data.role === "brand" ? "pending" : undefined,
        addresses: [],
        createdAt: new Date().toISOString(),
      };
      writeLocalUsers([...users, { ...nextUser, password: data.password }]);
      writeLocalSession(nextUser);
      setUser(nextUser);
      return { ok: true };
    }
    try {
      const supabase = getSupabaseClient();
      const { data: result, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            first_name: data.firstName,
            last_name: data.lastName,
            full_name: `${data.firstName} ${data.lastName}`,
            phone: data.phone,
            requested_role: data.role,
            brand_name: data.role === "brand" ? data.brandName : undefined,
            brand_tagline: data.role === "brand" ? data.brandTagline : undefined,
            brand_location: data.role === "brand" ? data.brandLocation : undefined,
          },
        },
      });
      if (error) throw error;
      return { ok: true, needsEmailConfirmation: !result.session };
    } catch (error) {
      console.error("Sign-up failed", error);
      return { ok: false, error: SAFE_AUTH_ERROR };
    }
  };

  const login = async (identifier: string, password: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      const email = identifier.trim().toLowerCase();
      const localUser = readLocalUsers().find(
        (candidate) => candidate.email === email && candidate.password === password,
      );
      if (!localUser) return { ok: false, error: "Invalid sign-in details." };
      const { password: _password, ...nextUser } = localUser;
      writeLocalSession(nextUser);
      setUser(nextUser);
      return { ok: true };
    }
    try {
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
      return { ok: false, error: "Invalid sign-in details." };
    }
  };

  const loginWithGoogle = async (): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { ok: false, error: "Google sign-in needs Supabase to be configured." };
    }
    try {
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
      console.error("Google sign-in failed", error);
      return {
        ok: false,
        error: "Google sign-in could not start. Please try again, or use email and password.",
      };
    }
  };

  const logout = async () => {
    if (!isSupabaseConfigured) {
      writeLocalSession(null);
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
        label: address.label || "Home",
        full_name: address.fullName,
        street: address.street,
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
    if (!user) return;
    if (isSupabaseConfigured) {
      const { error } = await getSupabaseClient()
        .from("profiles")
        .update({
          full_name:
            `${patch.firstName ?? user.firstName} ${patch.lastName ?? user.lastName}`.trim(),
          phone: patch.phone ?? user.phone ?? null,
        })
        .eq("id", user.id);
      if (error) throw error;
    }
    const nextUser = { ...user, ...patch };
    if (!isSupabaseConfigured) {
      const users = readLocalUsers();
      writeLocalUsers(
        users.map((candidate) =>
          candidate.id === user.id ? { ...candidate, ...patch } : candidate,
        ),
      );
      writeLocalSession(nextUser);
    }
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
