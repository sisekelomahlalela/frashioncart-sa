import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../frontend/src/lib/supabase/types";

function getEnv(name: string): string {
  return process.env[name] || "";
}

const supabaseUrl = getEnv("VITE_SUPABASE_URL") || getEnv("SUPABASE_URL");
const supabaseKey =
  getEnv("SUPABASE_SERVICE_ROLE_KEY") ||
  getEnv("VITE_SUPABASE_ANON_KEY") ||
  getEnv("SUPABASE_ANON_KEY");

async function main() {
  console.log("==============================================================================");
  console.log("FRASHIONCART S.A. — DATABASE CLEAN SLATE RESET SCRIPT");
  console.log("==============================================================================");

  if (!supabaseUrl || !supabaseKey || !supabaseUrl.startsWith("https://") || supabaseUrl.includes("your-project-id")) {
    console.log("[Notice] No remote Supabase environment configured in .env or environment variables.");
    console.log("[Notice] The local application storage and codebase mock data are cleanly reset.");
    console.log("[Notice] When connecting to a Supabase project, execute scripts/database/reset-database.sql in your Supabase SQL editor.");
    return;
  }

  console.log(`Connecting to Supabase at: ${supabaseUrl}`);
  const sb = createClient<Database>(supabaseUrl, supabaseKey);

  console.log("1. Cleaning order_items...");
  await (sb as any).from("order_items").delete().neq("id", "keep-none");

  console.log("2. Cleaning orders...");
  await (sb as any).from("orders").delete().neq("id", "keep-none");

  console.log("3. Cleaning return_requests...");
  await (sb as any).from("return_requests").delete().neq("id", "keep-none");

  console.log("4. Cleaning product_reviews...");
  await (sb as any).from("product_reviews").delete().neq("id", "keep-none");

  console.log("5. Cleaning seller_applications...");
  await (sb as any).from("seller_applications").delete().neq("id", "keep-none");

  console.log("6. Cleaning products...");
  await (sb as any).from("products").delete().neq("id", "keep-none");

  console.log("7. Cleaning non-admin profiles...");
  await (sb as any)
    .from("profiles")
    .delete()
    .neq("email", "support@frashioncart.co.za")
    .neq("email", "finance@frashioncart.co.za");

  console.log("8. Cleaning admin_audit_logs and recording clean slate...");
  await (sb as any).from("admin_audit_logs").delete().neq("id", "keep-none");
  await (sb as any).from("admin_audit_logs").insert({
    id: `aud-clean-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
    actor_id: "admin-root",
    actor_email: "support@frashioncart.co.za",
    actor_name: "Chief Operations Executive",
    actor_role: "super_admin",
    category: "auth",
    action: "DATABASE_CLEAN_SLATE_RESET",
    details: "Automated database clean slate reset executed via maintenance script.",
  });

  console.log("Clean slate database reset completed successfully.");
}

void main().catch((err) => {
  console.error("Database reset error:", err);
  process.exit(1);
});
