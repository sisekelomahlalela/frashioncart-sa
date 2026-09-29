import { defineConfig } from "nitro";

export default defineConfig({
  externals: {
    external: [
      "firebase-admin",
      "firebase-admin/app",
      "firebase-admin/auth"
    ]
  }
});
