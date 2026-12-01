import { defineConfig, devices } from "@playwright/test";

// PENNY_E2E_PORT: run beside another checkout's test server.
const SHARED_STATE = /(profiles|passkey|a11y|onboarding|import-text)\.spec\.ts$/;
const PORT = Number(process.env.PENNY_E2E_PORT ?? 3100);
// npm sets the script name on every platform, so the tier does not depend on shell quoting.
const SCRIPT = process.env.npm_lifecycle_event;
// The second PR invocation runs immediately after the first built the same commit.
const BUILD = process.env.PENNY_E2E_SKIP_BUILD === "1" ? "" : "npx next build && ";

// Runs against a production server with its own empty data folder, so tests never touch your real database.
export default defineConfig({
  testDir: "e2e",
  grep: SCRIPT === "e2e:p0" ? /@p0/ : undefined,
  grepInvert: SCRIPT === "e2e:rest" ? /@p0/ : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  // Nightly treats a retry that only passed the second time as a failure, so a flake is visible.
  failOnFlakyTests: process.env.PENNY_E2E_FAIL_ON_FLAKY === "1",
  reporter: [
    ["list"],
    ["junit", { outputFile: "test-results/junit.xml" }],
    ["json", { outputFile: "test-results/results.json" }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // System Chrome, so no browser download is needed; CI can switch to bundled Chromium.
    channel: process.env.CI ? undefined : "chrome",
    locale: "he-IL",
    // The app is Israel-time; the browser must agree, especially around midnight/weekends.
    timezoneId: "Asia/Jerusalem",
    trace: "retain-on-failure",
  },
  // Tests that change shared data (a second profile, the app lock) run last and alone, so they
  // can't send the other tests to the profile picker or the lock screen.
  projects: [
    {
      name: "desktop",
      testIgnore: SHARED_STATE,
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "mobile",
      testIgnore: SHARED_STATE,
      use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "a11y",
      testMatch: /a11y\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      // Onboarding and import reset household data, so they run after the stateless projects.
      name: "flows",
      testMatch: /(onboarding|import-text)\.spec\.ts$/,
      dependencies: ["desktop", "mobile", "a11y"],
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "lock",
      testMatch: /passkey\.spec\.ts$/,
      dependencies: ["desktop", "mobile", "a11y", "flows"],
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "profiles",
      testMatch: /profiles\.spec\.ts$/,
      dependencies: ["lock"],
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
  ],
  webServer: {
    // A production build: dev mode recompiles and reloads pages mid-test.
    command: `node -e "require('fs').rmSync('e2e/.data', { recursive: true, force: true })" && ${BUILD}npx next start -H 127.0.0.1 -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    timeout: 180_000,
    // Never attach to a server this test did not start: it could hold a developer's real data.
    reuseExistingServer: false,
    // PENNY_E2E enables the guarded reset endpoint used by e2e/fixtures/reset.ts. It is scoped to
    // this isolated data folder and still refuses a non-loopback host.
    env: { PENNY_DATA_DIR: "e2e/.data", PENNY_UPDATE_CHECK: "0", PENNY_E2E: "1" },
  },
});
