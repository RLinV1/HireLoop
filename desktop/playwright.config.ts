// End-to-end tests drive the built app (npm run build first) with
// Playwright's Electron support, against the stand-in server in
// e2e/stand-in.mjs, or a real HireLoop stack when HIRELOOP_E2E_API is set.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
});
