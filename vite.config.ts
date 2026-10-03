import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  // Support the existing browser-safe NEXT_PUBLIC_* Supabase variables.
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  plugins: [
    tanstackStart({ srcDirectory: "frontend/src", server: { entry: "server" } }),
    react(),
    tailwindcss(),
    nitro(),
  ],
  resolve: { tsconfigPaths: true },
  ssr: command === "build"
    ? { external: ["firebase-admin", "firebase-admin/app", "firebase-admin/auth"] }
    : undefined,
}));
