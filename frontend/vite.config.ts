import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The backend the dev server forwards /api to. The end-to-end tests point it at their own.
const apiUrl = process.env.ACCOUNTABLE_API_URL ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: apiUrl } },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
