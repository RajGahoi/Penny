#!/usr/bin/env node
/**
 * Compares qa/reports/load.json with qa/perf-baseline.json. Fails on a budget breach or on a
 * p95 regression above the configured percentage against the recorded baseline.
 *
 *   node scripts/check-perf.mjs [--report qa/reports/load.json]
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./qa/load-lib.mjs";

const args = process.argv.slice(2);
const index = args.indexOf("--report");
const reportFile = path.resolve(
  ROOT,
  index >= 0 ? args[index + 1] : path.join("qa", "reports", "load.json"),
);
const baseline = JSON.parse(fs.readFileSync(path.join(ROOT, "qa", "perf-baseline.json"), "utf8"));

if (!fs.existsSync(reportFile)) {
  console.error(`No load report at ${reportFile}. Run npm run test:load first.`);
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
const { p95Ms: budget, maxRegressionPercent, minRegressionMs = 0 } = baseline.budgets;
const failures = [];

for (const [endpoint, current] of Object.entries(report.endpoints ?? {})) {
  if (current.p95Ms > budget)
    failures.push(`${endpoint}: p95 ${current.p95Ms}ms over budget ${budget}ms`);
  if (current.errorRate > 0) failures.push(`${endpoint}: ${current.errors} failed responses`);

  const previous = baseline.endpoints?.[endpoint]?.p95Ms;
  if (typeof previous === "number" && previous > 0) {
    const regression = ((current.p95Ms - previous) / previous) * 100;
    // A couple of milliseconds on a single-digit endpoint is timer noise, not a regression.
    if (regression > maxRegressionPercent && current.p95Ms - previous > minRegressionMs)
      failures.push(
        `${endpoint}: p95 regressed ${regression.toFixed(1)}% (${previous}ms -> ${current.p95Ms}ms)`,
      );
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(
  `performance within budget (p95 <= ${budget}ms, regression <= ${maxRegressionPercent}%)`,
);
