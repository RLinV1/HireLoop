import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 420_000,
  workers: 4,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  maxFailures: 0,
  use: {
    baseURL: "http://localhost:3000",
    actionTimeout: 10_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    permissions: ["clipboard-read", "clipboard-write"],
    contextOptions: { reducedMotion: "no-preference" },
  },
  projects: [
    {
      name: "desktop",
      testIgnore: "phone.spec.mjs",
      use: { viewport: { width: 1440, height: 900 } },
    },
    { name: "phone", testMatch: "phone.spec.mjs", use: { ...devices["Pixel 7"] } },
  ],
});
