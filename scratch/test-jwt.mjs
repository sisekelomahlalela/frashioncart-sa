import jwt from "jsonwebtoken";
import { createClient } from "@supabase/supabase-js";
import 'dotenv/config';

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const jwtSecret = process.env.SUPABASE_JWT_SECRET;

console.log({url: !!url, anonKey: !!anonKey, jwtSecret: !!jwtSecret});

const token = jwt.sign(
    {
      aud: "authenticated",
      role: "authenticated",
      sub: "00000000-0000-0000-0000-000000000000",
      email: "test@example.com",
    },
    jwtSecret,
    { expiresIn: "1h" },
);

const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } }
});

async function run() {
    const res = await client.from("seller_onboarding_field_requirements").select("*").eq("is_active", true);
    console.log(res);
}

run();
