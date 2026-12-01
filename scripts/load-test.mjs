#!/usr/bin/env node
/**
 * HTTP load gate: a disposable server with 36k transactions should still answer the main reads
 * under the p95 budget. Requires a running Penny instance (see scripts/qa/load-lib.mjs).
 *
 *   PENNY_BASE_URL=http://127.0.0.1:41234 node scripts/load-test.mjs
 */
import autocannon from "autocannon";
import {
  BASE_URL,
  assertBudget,
  assertServer,
  readBaseline,
  summarize,
  writeReport,
} from "./qa/load-lib.mjs";

const DURATION = Number(process.env.PENNY_LOAD_SECONDS ?? 5);
const CONNECTIONS = Number(process.env.PENNY_LOAD_CONNECTIONS ?? 10);

const SCENARIOS = [
  "/api/home",
  "/api/transactions?limit=50",
  "/api/budgets",
  "/api/overview",
  "/api/summary",
];

function run(url) {
  return new Promise((resolve, reject) => {
    autocannon(
      { url, connections: CONNECTIONS, duration: DURATION, pipelining: 1 },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
}

async function main() {
  await assertServer();
  const baseline = readBaseline();
  const budget = baseline.budgets.p95Ms;
  const report = {
    version: 1,
    kind: "load",
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    durationSeconds: DURATION,
    connections: CONNECTIONS,
    rows: Number(process.env.PENNY_LOAD_ROWS ?? 36_000),
    budgets: baseline.budgets,
    endpoints: {},
  };

  const failures = [];
  for (const path of SCENARIOS) {
    const result = await run(`${BASE_URL}${path}`);
    const summary = summarize(result, budget);
    report.endpoints[path] = summary;
    try {
      assertBudget(`GET ${path}`, summary, budget);
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error));
    }
    console.log(
      `GET ${path}: p95 ${summary.p95Ms}ms, ${Math.round(summary.rps)} rps, ${summary.errors} errors`,
    );
  }

  // Write even when a budget failed: the nightly artifact is the only p95 evidence on a red run.
  const file = writeReport("load.json", report);
  console.log(`wrote ${file}`);
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
