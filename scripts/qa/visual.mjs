#!/usr/bin/env node
/**
 * Runs the visual project with PENNY_VISUAL=1. The baselines must be generated and compared in the
 * pinned Playwright Linux image so fonts and OS rendering do not drift.
 *
 *   node scripts/qa/visual.mjs                 # compare
 *   node scripts/qa/visual.mjs --update-snapshots
 */
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  // The spec seeds its own household, so the dedicated gate does not need the ordered E2E chain.
  ["playwright", "test", "--project=visual", "--no-deps", ...args],
  {
    stdio: "inherit",
    env: { ...process.env, PENNY_VISUAL: "1" },
    shell: process.platform === "win32",
  },
);

process.exit(result.status ?? 1);
