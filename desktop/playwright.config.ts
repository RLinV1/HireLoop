// End-to-end tests drive the built app (npm run build first) with
// Playwright's Electron support, against the stand-in server in
// e2e/stand-in.mjs, or a real HireLoop stack when HIRELOOP_E2E_API is set.
import { defineConfig } from "@playwright/test";

// With HIRELOOP_E2E_API set, only the real-stack tests run; otherwise only the stand-in's.
const stack = !!process.env.HIRELOOP_E2E_API;

export default defineConfig({
  testDir: "e2e",
  testMatch: stack ? "stack.spec.ts" : "app.spec.ts",
  timeout: 60_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
});
