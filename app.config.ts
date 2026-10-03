import { defineConfig } from "@tanstack/react-start/config";

export default defineConfig({
  server: {
    externals: {
      external: ["firebase-admin", "firebase-admin/app", "firebase-admin/auth"],
    },
  },
});
