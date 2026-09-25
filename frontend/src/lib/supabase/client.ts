import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@shared/types/database.types";

let client: SupabaseClient<Database> | null = null;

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
