#!/usr/bin/env node
// The full Playwright run is two invocations, exactly like CI: P0 first (it builds and serves the
// production app), then the rest against the same build. A single `playwright test` mixes every
// project and lets stateful specs race the read-only ones, which shows up as a flaky onboarding
// redirect. Keeping the tiers separate also reuses the build instead of making it twice.
//
// The config reads npm_lifecycle_event to pick the grep tier, so each run sets that value and
// invokes the local Playwright CLI directly (no npm.cmd shell needed on Windows).

import { spawnSync } from "node:child_process";

function run(tier, extraEnv = {}) {
  const result = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
    stdio: "inherit",
    env: { ...process.env, npm_lifecycle_event: tier, ...extraEnv },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("e2e:p0");
run("e2e:rest", { PENNY_E2E_SKIP_BUILD: "1" });
