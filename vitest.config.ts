import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vitest/config";

// Shared timeouts: migration and import tests run every SQL file against a real DB, and shared CI
// runners (Windows) need well over the 5s default.
const testTimeout = 60_000;
const hookTimeout = 60_000;

const alias = [
  { find: "@", replacement: path.resolve(__dirname, "src") },
  { find: /^server-only$/, replacement: path.resolve(__dirname, "tests/server-only-stub.ts") },
  // Client components read copy and routing through these modules. Component tests use the
  // deterministic doubles in tests/mocks so they exercise the component, not the framework.
  // Anchored regexes so subpaths such as next-intl/plugin still resolve to the real package.
  { find: /^next-intl$/, replacement: path.resolve(__dirname, "tests/mocks/next-intl.tsx") },
  {
    find: /^next\/navigation$/,
    replacement: path.resolve(__dirname, "tests/mocks/next-navigation.ts"),
  },
];

export default defineConfig({
  test: {
    // L2 Component tests run in happy-dom, L1 unit and fuzz tests stay in node, so a stray DOM
    // dependency in server code fails loudly instead of working by accident.
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/components/**", "tests/fuzz/**"],
          environment: "node",
          setupFiles: ["tests/setup-data-dir.ts"],
          testTimeout,
          hookTimeout,
        },
      },
      {
        extends: true,
        plugins: [react()],
        test: {
          name: "components",
          include: ["tests/components/**/*.test.tsx"],
          environment: "happy-dom",
          setupFiles: ["tests/setup-data-dir.ts", "tests/setup-components.ts"],
          testTimeout,
          hookTimeout,
        },
      },
      {
        extends: true,
        test: {
          name: "fuzz",
          include: ["tests/fuzz/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/setup-data-dir.ts"],
          testTimeout,
          hookTimeout,
        },
      },
    ],
    coverage: {
      provider: "v8",
      // lcov feeds SonarQube (sonar.javascript.lcov.reportPaths); text-summary prints the gate result.
      reporter: ["text-summary", "lcov", "json-summary"],
      reportsDirectory: "coverage",
      // The blocking gate covers the layers this suite owns: pure logic and every server module
      // (routes, queries, scrapers, sync). Component coverage is tracked separately by
      // vitest.components-coverage.config.ts until the business components reach the 90/85 floor;
      // moving it into this gate before then would only mean lowering the existing floors.
      include: ["src/lib/**/*.{ts,tsx}", "src/server/**/*.{ts,tsx}", "src/proxy.ts"],
      exclude: ["src/**/*.d.ts"],
      // Floors that lock in the current suite. They sit just under the measured numbers:
      // raise them when coverage rises, never lower them to green a build.
      thresholds: {
        // Measured on 2026-12-02 after the install/manual-entry pass (`vitest run --coverage`):
        // 87.47 / 77.03 / 88.75 / 90.03. The floors are those values rounded down, so the line
        // target (90) is now enforced. The branch target (85) is still tracked in
        // docs/qa/scorecard.md; the remaining gap is the browser scrapers and the Telegram bot.
        statements: 87,
        branches: 77,
        functions: 88,
        lines: 90,
        // The core that must not lose money or data gets its own floor per file, set to the
        // measured value rounded down (a ratchet). The target is 90 lines / 85 branches.
        "src/lib/random-id.ts": { statements: 100, branches: 77, functions: 100, lines: 100 },
        "src/lib/money.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        "src/lib/money-contract.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        "src/lib/merchant-normalize.ts": {
          statements: 100,
          branches: 83,
          functions: 100,
          lines: 100,
        },
        "src/server/lib/dedup.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        "src/lib/sync-schedule.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        // Sync was one 97/92/100/97 group before the durable backend added jobs, provider health and
        // post-processing to it. The group floor is now a per-file ratchet at measured values, so a
        // large new file cannot hide behind a well-covered small one.
        "src/server/sync/activity.ts": {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        "src/server/sync/categorize-local.ts": {
          statements: 96,
          branches: 93,
          functions: 100,
          lines: 100,
        },
        "src/server/sync/lock.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        "src/server/sync/orchestrator.ts": {
          statements: 96,
          branches: 88,
          functions: 100,
          lines: 97,
        },
        "src/server/sync/otp-bridge.ts": {
          statements: 100,
          branches: 92,
          functions: 100,
          lines: 100,
        },
        "src/server/sync/post-process.ts": {
          statements: 96,
          branches: 87,
          functions: 100,
          lines: 96,
        },
        "src/server/sync/provider-health.ts": {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        "src/server/sync/scheduler.ts": {
          statements: 98,
          branches: 90,
          functions: 94,
          lines: 100,
        },
        "src/server/sync/ai-categorize.ts": {
          statements: 93,
          branches: 72,
          functions: 100,
          lines: 97,
        },
        // Import v2: the pure engine is deterministic and must stay well covered. Floors are the
        // measured ratchet for the new suite; raise them as tests grow (target 100/90).
        "src/lib/import/**": { statements: 82, branches: 75, functions: 85, lines: 85 },
        "src/lib/import/classify.ts": { statements: 83, branches: 81, functions: 100, lines: 82 },
        "src/lib/import/categorize.ts": { statements: 82, branches: 77, functions: 80, lines: 87 },
        "src/lib/import/dedupe.ts": { statements: 97, branches: 95, functions: 100, lines: 100 },
        "src/lib/import/normalize.ts": { statements: 93, branches: 88, functions: 100, lines: 97 },
        "src/lib/import/validate.ts": { statements: 91, branches: 94, functions: 100, lines: 92 },
        // The provider adapters are small but decide where a key and a transaction are sent.
        "src/server/ai/providers/openai.ts": {
          statements: 100,
          branches: 88,
          functions: 100,
          lines: 100,
        },
        "src/server/insights/fx-rates.ts": {
          statements: 100,
          branches: 77,
          functions: 100,
          lines: 100,
        },
        "src/lib/category-keys.ts": { statements: 100, branches: 60, functions: 100, lines: 100 },
        "src/lib/merchant-dictionary.ts": {
          statements: 95,
          branches: 90,
          functions: 100,
          lines: 95,
        },
        "src/server/db/migrate.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
        // Measured 100 on some runs and 95/87 on most: one branch depends on test timing.
        "src/server/db/backup.ts": { statements: 95, branches: 87, functions: 100, lines: 100 },
        "src/server/lib/portable-backup.ts": {
          statements: 98,
          branches: 91,
          functions: 100,
          lines: 99,
        },
        // tests/encryption-core.test.ts runs the POSIX and the Windows (icacls) branch on every platform.
        // Keep the lower of the Linux and Windows numbers: CI runs both.
        "src/server/lib/encryption.ts": {
          statements: 100,
          branches: 88,
          functions: 100,
          lines: 100,
        },
        "src/proxy.ts": { statements: 96, branches: 93, functions: 100, lines: 97 },
      },
    },
  },
  resolve: { alias },
});
