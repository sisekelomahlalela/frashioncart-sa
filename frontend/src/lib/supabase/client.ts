import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

function getEnvVar(name: string): string {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    const val = (import.meta.env as Record<string, string | undefined>)[name];
    if (val) return val;
  }
  if (typeof process !== "undefined" && process.env) {
    const val = process.env[name];
    if (val) return val;
  }
  return "";
}

const supabaseUrl =
  getEnvVar("VITE_SUPABASE_URL") ||
  getEnvVar("SUPABASE_URL") ||
  "";

const supabaseAnonKey =
  getEnvVar("VITE_SUPABASE_ANON_KEY") ||
  getEnvVar("SUPABASE_ANON_KEY") ||
  "";

let clientInstance: SupabaseClient<Database> | null = null;

/**
 * Returns true if both Supabase URL and anon key are configured in environment variables.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith("https://") &&
    !supabaseUrl.includes("your-project-ref")
  );
}

/**
 * Returns the active Supabase client singleton, or null if not yet configured.
 */
export function getSupabase(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!clientInstance) {
    clientInstance = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return clientInstance;
}

export const supabase = isSupabaseConfigured() ? getSupabase() : null;
