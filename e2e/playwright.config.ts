import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// The tests' own database, seeded fresh at the start of each run. Never data/accountable.db.
export const E2E_DB = path.join(os.tmpdir(), "accountable-e2e.db");
const API_PORT = 8100;
const WEB_PORT = 5180;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  outputDir: "../test-results",
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // Seed a fresh database, then start the backend on it.
      command: `uv run python -m accountable.seed && uv run python -m uvicorn --factory accountable.main:create_app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: "..",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB: E2E_DB },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: "../frontend",
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: { ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}`, BROWSER: "none" },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
