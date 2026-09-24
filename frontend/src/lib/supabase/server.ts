import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@shared/types/database.types";

type ServerEnvName = "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY";

function readServerEnv(name: ServerEnvName) {
  const env =
    typeof process !== "undefined"
      ? process.env
      : typeof import.meta !== "undefined"
        ? (import.meta as { env?: Record<string, string | undefined> }).env
        : undefined;
  const value =
    env?.[`VITE_${name}`] ??
    env?.[`NEXT_PUBLIC_${name}`] ??
    (name === "SUPABASE_PUBLISHABLE_KEY"
      ? (env?.VITE_SUPABASE_ANON_KEY ?? env?.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      : undefined);

  if (!value) {
    throw new Error(`Missing VITE_${name} in environment. Configure .env.local.`);
  }

  return value;
}

export function createSupabaseServerClient(): SupabaseClient<Database> {
  return createClient<Database>(
    readServerEnv("SUPABASE_URL"),
    readServerEnv("SUPABASE_PUBLISHABLE_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    },
  );
}

export async function getSupabaseUser() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
}
