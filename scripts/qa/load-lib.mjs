import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const REPORT_DIR = path.join(ROOT, "qa", "reports");
export const BASE_URL = (process.env.PENNY_BASE_URL ?? "http://127.0.0.1:41234").replace(/\/$/, "");

export function readBaseline() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "qa", "perf-baseline.json"), "utf8"));
}

export async function assertServer() {
  const url = `${BASE_URL}/api/health`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    throw new Error(
      `No Penny server at ${BASE_URL} (${error instanceof Error ? error.message : error}). ` +
        "Start one with `npm run build && PENNY_DATA_DIR=qa/.load-data npx next start -H 127.0.0.1 -p 41234`, " +
        "or set PENNY_BASE_URL.",
    );
  }
}

export function writeReport(name, report) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const file = path.join(REPORT_DIR, name);
  fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  return file;
}

export function summarize(result, budget) {
  const latency = result.latency ?? {};
  // autocannon returns `requests` as its statistics object, not a number. Treating it as a number
  // produced NaN error rates, so a dead server looked green (H-03).
  const stats = result.requests;
  const requests =
    typeof stats === "number" ? stats : Number(stats?.total ?? stats?.sent ?? 0) || 0;
  const errors = (result.non2xx ?? 0) + (result.errors ?? 0) + (result.timeouts ?? 0);
  return {
    requests,
    errors,
    // No completed requests plus errors means every attempt failed; report 100%, not 0%.
    errorRate: requests > 0 ? errors / requests : errors > 0 ? 1 : 0,
    rps: stats?.average ?? 0,
    p50Ms: latency.p50 ?? 0,
    p95Ms: latency.p97_5 ?? latency.p99 ?? 0,
    p99Ms: latency.p99 ?? 0,
    maxMs: latency.max ?? 0,
    budgetMs: budget,
  };
}

export function assertBudget(label, summary, budget) {
  if (summary.p95Ms > budget) {
    throw new Error(`${label}: p95 ${summary.p95Ms}ms exceeds the ${budget}ms budget`);
  }
  if (summary.errorRate > 0) {
    throw new Error(`${label}: ${summary.errors} non-2xx/error responses`);
  }
}
