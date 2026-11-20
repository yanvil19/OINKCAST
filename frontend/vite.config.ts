/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Django runs on port 8000 on your laptop. Vite forwards these paths to it, so the
// browser sees one origin: no CORS setup, and the session and CSRF cookies just work.
const DJANGO_URL = "http://localhost:8000";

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
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
