import { defineConfig, devices } from "@playwright/test";

// PENNY_E2E_PORT: run beside another checkout's test server.
// Specs that reset the household, change the lock or replace the database are kept out of the
// stateless projects and run in an ordered chain after them.
const SHARED_STATE =
  /(profiles|passkey|a11y|onboarding|manual-entry|import-text|backup|visual|auth)\.spec\.ts$/;
const PORT = Number(process.env.PENNY_E2E_PORT ?? 3100);
// Local runs use the installed Chrome; CI sets PENNY_E2E_CHANNEL=chromium and uses the browser
// bundled with the pinned Playwright image, so the visual baselines are reproducible.
const CHANNEL = process.env.PENNY_E2E_CHANNEL === "chromium" ? undefined : ("chrome" as const);
// npm sets the script name on every platform, so the tier does not depend on shell quoting.
const SCRIPT = process.env.npm_lifecycle_event;
// The second PR invocation runs immediately after the first built the same commit.
const BUILD = process.env.PENNY_E2E_SKIP_BUILD === "1" ? "" : "npx next build && ";

// Runs against a production server with its own empty data folder, so tests never touch your real database.
// Project order is a dependency chain, not a preference:
//   desktop/mobile/a11y (read-only) -> flows (onboarding) -> imports (text import) -> lock (changes
//   the app lock) -> profiles (adds a second profile) -> backup (restores a whole database) ->
//   visual (resets and seeds, skipped unless PENNY_VISUAL=1) -> auth (leaves app_users behind, so
//   it must be last).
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
    // System Chrome locally; CI uses bundled Chromium from the pinned Playwright image.
    channel: CHANNEL,
    locale: "he-IL",
    // The app is Israel-time; the browser must agree, especially around midnight/weekends.
    timezoneId: "Asia/Jerusalem",
    trace: "retain-on-failure",
  },
  // Tests that change shared data (a second profile, the app lock, a restore or a user account)
  // run last and alone, so they can't send the other tests to the profile picker or the lock screen.
  projects: [
    {
      name: "desktop",
      testIgnore: SHARED_STATE,
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      name: "mobile",
      testIgnore: SHARED_STATE,
      use: { ...devices["Pixel 7"], channel: CHANNEL },
    },
    {
      name: "a11y",
      testMatch: /a11y\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // Manual entry writes rows, so it runs after the read-only projects and before onboarding
      // resets the household. Desktop and mobile viewports share this one project to keep the
      // state chain intact.
      name: "manual",
      testMatch: /manual-entry\.spec\.ts$/,
      dependencies: ["desktop", "mobile", "a11y"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // Onboarding resets household data, so it runs after the stateless projects.
      name: "flows",
      testMatch: /onboarding\.spec\.ts$/,
      dependencies: ["desktop", "mobile", "a11y", "manual"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // A separate project, not a second file in `flows`: Playwright runs files in one project in
      // parallel across workers. Import's beforeEach completes onboarding, which raced the
      // first-run test's "welcome" write and sent / to /focus. The dependency serializes the files.
      name: "imports",
      testMatch: /import-text\.spec\.ts$/,
      dependencies: ["flows"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      name: "lock",
      testMatch: /passkey\.spec\.ts$/,
      dependencies: ["imports"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      name: "profiles",
      testMatch: /profiles\.spec\.ts$/,
      dependencies: ["lock"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // A restore replaces the database; nothing after it may depend on data made before it.
      name: "backup",
      testMatch: /backup\.spec\.ts$/,
      dependencies: ["profiles"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // Baselines are Linux-generated in the pinned Playwright image; the spec skips on a machine
      // that has no baselines unless PENNY_VISUAL=1.
      name: "visual",
      testMatch: /visual\.spec\.ts$/,
      dependencies: ["backup"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
    },
    {
      // auth runs last because it leaves app_users behind; the next invocation deletes e2e/.data.
      name: "auth",
      testMatch: /auth\.spec\.ts$/,
      dependencies: ["visual"],
      use: { ...devices["Desktop Chrome"], channel: CHANNEL },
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
