/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Django runs on port 8000 on your laptop. Vite forwards these paths to it, so the
// browser sees one origin: no CORS setup, and the session and CSRF cookies just work.
const DJANGO_URL = "http://localhost:8000";

// Cloudflare Pages sets CF_PAGES while it builds. Without VITE_API_URL the live site would ask
// itself for /api and get its own home page back, so stop the build instead.
function ensureApiUrlForCloudflare() {
  const isCloudflareBuild = process.env.CF_PAGES === "1";
  const apiUrl = process.env.VITE_API_URL ?? "";
  if (isCloudflareBuild && !apiUrl.startsWith("https://")) {
    throw new Error("Set VITE_API_URL (https://api.oinkcast.site) in the Cloudflare Pages settings.");
  }
}

ensureApiUrlForCloudflare();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": DJANGO_URL,
      "/_allauth": DJANGO_URL,
      // Google and Discord send people back to /accounts/<provider>/login/callback/.
      "/accounts": DJANGO_URL,
      "/ws": { target: DJANGO_URL, ws: true },
    },
  },
  test: {
    // Bound contention between full-app jsdom tests and allow for a cold route load.
    maxWorkers: 3,
    testTimeout: 15_000,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
