#!/usr/bin/env node
/**
 * Soak gate: mixed reads for 30-60 minutes, watching error rate and latency drift. Short by
 * default so it is usable locally; nightly sets PENNY_SOAK_SECONDS=3600.
 *
 *   PENNY_BASE_URL=http://127.0.0.1:41234 PENNY_SOAK_SECONDS=3600 node scripts/soak-test.mjs
 */
import autocannon from "autocannon";
import { BASE_URL, assertServer, readBaseline, summarize, writeReport } from "./qa/load-lib.mjs";

const DURATION = Number(process.env.PENNY_SOAK_SECONDS ?? 60);
const CONNECTIONS = Number(process.env.PENNY_SOAK_CONNECTIONS ?? 5);

const PATHS = [
  "/api/home",
  "/api/transactions?limit=50",
  "/api/budgets",
  "/api/overview",
  "/api/summary",
];

function run() {
  return new Promise((resolve, reject) => {
    autocannon(
      {
        url: BASE_URL,
        connections: CONNECTIONS,
        duration: DURATION,
        pipelining: 1,
        requests: PATHS.map((path) => ({ path })),
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
}

async function main() {
  await assertServer();
  const baseline = readBaseline();
  const result = await run();
  const summary = summarize(result, baseline.budgets.p95Ms);

  const report = {
    version: 1,
    kind: "soak",
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    durationSeconds: DURATION,
    connections: CONNECTIONS,
    endpoints: PATHS,
    summary,
  };
  const file = writeReport("soak.json", report);

  console.log(
    `soak ${DURATION}s: ${summary.requests} requests, ${summary.errors} errors, ` +
      `p95 ${summary.p95Ms}ms, p99 ${summary.p99Ms}ms`,
  );
  console.log(`wrote ${file}`);

  if (summary.errorRate > 0) throw new Error(`soak saw ${summary.errors} failed responses`);
  if (summary.p95Ms > baseline.budgets.p95Ms)
    throw new Error(`soak p95 ${summary.p95Ms}ms exceeds ${baseline.budgets.p95Ms}ms`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
