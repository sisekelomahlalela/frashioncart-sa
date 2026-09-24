import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@shared/types/database.types";

let client: SupabaseClient<Database> | null = null;

const browserEnv =
  typeof import.meta !== "undefined"
    ? ((import.meta as { env?: Record<string, string | undefined> }).env ?? {})
    : {};

type PublicEnvName = "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY";

function readPublicEnv(name: PublicEnvName): string {
  const names =
    name === "SUPABASE_PUBLISHABLE_KEY"
      ? [
          "VITE_SUPABASE_PUBLISHABLE_KEY",
          "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
          "VITE_SUPABASE_ANON_KEY",
          "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        ]
      : ["VITE_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"];

  for (const envName of names) {
    const value =
      browserEnv[envName] ?? (typeof process !== "undefined" ? process.env[envName] : undefined);
    if (value) return value;
  }
  return "";
}

export const isSupabaseConfigured = Boolean(
  readPublicEnv("SUPABASE_URL") && readPublicEnv("SUPABASE_PUBLISHABLE_KEY"),
);

function requiredPublicEnv(name: PublicEnvName) {
  const value = readPublicEnv(name);
  if (!value) {
    throw new Error(
      `Missing Supabase ${name}. Configure VITE_${name} or NEXT_PUBLIC_${name} in .env.local.`,
    );
  }
  return value;
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!client) {
    if (!isSupabaseConfigured) {
      throw new Error(
        "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.",
      );
    }

    client = createClient<Database>(
      requiredPublicEnv("SUPABASE_URL"),
      requiredPublicEnv("SUPABASE_PUBLISHABLE_KEY"),
      {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      },
    );
  }

  return client;
}
