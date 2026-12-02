#!/usr/bin/env node
// Runs the install matrix that is safe on a developer machine and in CI.
// Destructive service/hosts/volume scenarios stay in docs/qa/install-matrix.md and run in an
// isolated VM; this harness executes the contracts, the upgrade path and Docker config validation.
//
// Usage: node scripts/qa/install-matrix.mjs --scope=source|docker|upgrade|uninstall|failure [--dry-run]

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const scopeArg = args.find((a) => a.startsWith("--scope="));
const scope = scopeArg ? scopeArg.slice("--scope=".length) : "source";
const dryRun = args.includes("--dry-run");
const SCOPES = ["source", "docker", "upgrade", "uninstall", "failure"];
if (!SCOPES.includes(scope)) {
  console.error(`install-matrix: unknown scope "${scope}" (${SCOPES.join(", ")})`);
  process.exit(2);
}

const steps = [];

function read(file) {
  return fs.readFileSync(path.resolve(file), "utf8");
}

function step(name, fn) {
  const started = Date.now();
  if (dryRun) {
    steps.push({ name, status: "dry-run", ms: 0 });
    console.log(`[dry-run] ${name}`);
    return;
  }
  try {
    fn();
    steps.push({ name, status: "passed", ms: Date.now() - started });
    console.log(`[passed] ${name}`);
  } catch (error) {
    steps.push({ name, status: "failed", ms: Date.now() - started, error: error.message });
    console.error(`[failed] ${name}: ${error.message}`);
  }
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    stdio: "inherit",
    env: { ...process.env, ...options.env },
    cwd: options.cwd ?? process.cwd(),
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${command} ${commandArgs.join(" ")} exited ${result.status}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// npm/npx may be blocked by a PowerShell execution policy and .cmd spawn rules; the local Vitest
// entry point is portable and uses the same configuration.
function vitest(testArgs) {
  run(process.execPath, ["node_modules/vitest/vitest.mjs", "run", ...testArgs]);
}

function checkSource() {
  step("setup checks the platform and Node before build/install", () => {
    const text = read("scripts/setup.mjs");
    const main = text.slice(text.indexOf("export async function main"));
    assert(
      main.indexOf("assertNodeVersion()") < main.indexOf("buildNextApp()"),
      "Node check after build",
    );
    assert(
      main.indexOf("assertSupportedPlatform()") < main.indexOf("buildNextApp()"),
      "platform check after build",
    );
    assert(main.includes("invokedDirectly"), "setup has no import guard");
  });
  step("source install contracts", () => vitest(["tests/install"]));
}

function checkDocker() {
  step("docker compose config accepts the configurable names", () => {
    run("docker", ["compose", "config", "--quiet"], {
      env: {
        COMPOSE_PROJECT_NAME: `penny-qa-${process.pid}`,
        PENNY_CONTAINER_NAME: `penny-qa-${process.pid}`,
        PENNY_VOLUME_NAME: `penny-qa-${process.pid}-data`,
      },
    });
    const compose = read("docker-compose.yml");
    assert(compose.includes("${PENNY_CONTAINER_NAME:-penny}"), "container_name is not overridable");
    assert(compose.includes("${PENNY_VOLUME_NAME:-penny-data}"), "volume is not overridable");
    // The service must reference the Compose volume key; `name:` controls the real volume name.
    assert(compose.includes("penny-data:/data"), "service does not mount the declared volume key");
  });
}

function checkUpgrade() {
  step("a 001-105 database upgrades with 106 and keeps a backup path", () => {
    vitest(["tests/description-source-migration.test.ts", "tests/migrate-core.test.ts"]);
  });
}

function checkUninstall() {
  step("uninstall keeps data/ and the repo", () => {
    const text = read("scripts/uninstall.mjs");
    assert(!/rmSync\([^)]*data/i.test(text), "uninstall removes data/");
    vitest(["tests/data-safety.test.ts", "tests/restore-safety.test.ts"]);
  });
}

function checkFailure() {
  step("installer refuses a destructive PENNY_DIR", () => {
    vitest(["tests/install/installer-safety.test.ts"]);
  });
}

const handlers = {
  source: checkSource,
  docker: checkDocker,
  upgrade: checkUpgrade,
  uninstall: checkUninstall,
  failure: checkFailure,
};

handlers[scope]();

fs.mkdirSync("qa/reports", { recursive: true });
const out = path.join("qa/reports", `install-${scope}.json`);
fs.writeFileSync(
  out,
  JSON.stringify(
    {
      scope,
      dryRun,
      platform: process.platform,
      node: process.versions.node,
      startedAt: new Date().toISOString(),
      steps,
      status: steps.every((s) => s.status !== "failed")
        ? dryRun
          ? "dry-run"
          : "passed"
        : "failed",
    },
    null,
    2,
  ),
);
console.log(`install-matrix wrote ${out}`);
if (steps.some((s) => s.status === "failed")) process.exit(1);
