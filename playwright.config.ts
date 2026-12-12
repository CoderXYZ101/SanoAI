import { defineConfig, devices } from "@playwright/test";

/**
 * Browser smoke tests (tests/). They need the Auth + Firestore emulators; CI runs them in .github/workflows/ci.yml.
 * Needs the dev dependency @playwright/test and, once, `npx playwright install chromium`.
 * Locally: terminal 1 `npm run emulators`, terminal 2 `npx playwright test` (it starts `npm run dev` itself).
 * To test an already served build instead, set SMOKE_BASE_URL. That build must have been made with the settings below.
 */
const served = process.env.SMOKE_BASE_URL;

export default defineConfig({
  testDir: "tests",
  workers: 1, // one shared emulator account, used in order
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  timeout: 120_000, // the dev server compiles each page on first visit
  expect: { timeout: 30_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: served ?? "http://localhost:3000", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: served
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000",
        // never reuse a server that may have been started against the real Firebase project
        reuseExistingServer: false,
        timeout: 180_000,
        env: { ...(process.env as Record<string, string>), NEXT_PUBLIC_USE_EMULATORS: "true", NEXT_PUBLIC_MANAGED_AI_URL: "", NEXT_PUBLIC_DEMO_BILLING: "" },
      },
});
