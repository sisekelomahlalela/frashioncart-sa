import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@shared/types/database.types";

let client: SupabaseClient<Database> | null = null;
const REMEMBER_ME_KEY = "frashioncart.auth.remember";
const SUPABASE_TOKEN_KEY = "frashioncart.auth.supabase_token";

type PublicEnvName = "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY";

function readPublicEnv(name: PublicEnvName): string {
  if (name === "SUPABASE_URL") {
    return import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  }

  return (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env.VITE_SUPABASE_ANON_KEY ??
    import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ""
  );
}

export const isSupabaseConfigured = Boolean(
  readPublicEnv("SUPABASE_URL") && readPublicEnv("SUPABASE_PUBLISHABLE_KEY"),
);

export function setAuthRememberMe(remember: boolean) {
  localStorage.setItem(REMEMBER_ME_KEY, remember ? "persistent" : "session");
}

export function getAuthRememberMe() {
  return localStorage.getItem(REMEMBER_ME_KEY) !== "session";
}

const authStorage = {
  getItem(key: string) {
    const storage =
      localStorage.getItem(REMEMBER_ME_KEY) === "session" ? sessionStorage : localStorage;
    return storage.getItem(key);
  },
  setItem(key: string, value: string) {
    const useSessionStorage = localStorage.getItem(REMEMBER_ME_KEY) === "session";
    const storage = useSessionStorage ? sessionStorage : localStorage;
    const otherStorage = useSessionStorage ? localStorage : sessionStorage;
    storage.setItem(key, value);
    otherStorage.removeItem(key);
  },
  removeItem(key: string) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

function requiredPublicEnv(name: PublicEnvName) {
  const value = readPublicEnv(name);
  if (!value) {
    throw new Error(
      `Missing Supabase ${name}. Configure VITE_${name} or NEXT_PUBLIC_${name} in .env.local.`,
    );
  }
  return value;
}

export function getSupabaseToken() {
  return authStorage.getItem(SUPABASE_TOKEN_KEY);
}

export function setSupabaseToken(token: string | null) {
  if (token) {
    authStorage.setItem(SUPABASE_TOKEN_KEY, token);
  } else {
    authStorage.removeItem(SUPABASE_TOKEN_KEY);
  }
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!client) {
    if (!isSupabaseConfigured) {
      throw new Error(
        "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.",
      );
    }

    const token = getSupabaseToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    client = createClient<Database>(
      requiredPublicEnv("SUPABASE_URL"),
      requiredPublicEnv("SUPABASE_PUBLISHABLE_KEY"),
      {
        global: {
          headers,
        },
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: authStorage,
        },
      },
    );
  }

  return client;
}

export function recreateSupabaseClient() {
  client = null;
}
