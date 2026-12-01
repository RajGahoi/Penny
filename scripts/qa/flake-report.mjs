#!/usr/bin/env node
/**
 * Counts flaky tests in the Playwright JSON report and fails above the nightly budget. A retry
 * that only passed the second time is a real flake: the release policy is under 1% of executed
 * tests, with a named issue and a two-week quarantine for every entry.
 *
 *   node scripts/qa/flake-report.mjs [--report test-results/results.json] [--max-percent 1]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const args = process.argv.slice(2);
const valueOf = (flag, fallback) => {
  const index = args.indexOf(flag);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const reportFile = path.resolve(
  ROOT,
  valueOf("--report", path.join("test-results", "results.json")),
);
const maxPercent = Number(valueOf("--max-percent", "1"));

if (!fs.existsSync(reportFile)) {
  console.error(`No Playwright report at ${reportFile}. Run the E2E suite first.`);
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));

/** Walks the Playwright JSON tree: suite.specs plus nested suite.suites. */
function collectSpecs(suite, out = []) {
  for (const spec of suite.specs ?? []) out.push(spec);
  for (const child of suite.suites ?? []) collectSpecs(child, out);
  return out;
}

const specs = (report.suites ?? []).flatMap((suite) => collectSpecs(suite));
const executed = [];
const flaky = [];

for (const spec of specs) {
  const tests = spec.tests ?? [];
  const statuses = tests.map((entry) => entry.status);
  const ran = statuses.some((status) => status !== "skipped");
  if (!ran) continue;
  executed.push(spec);
  if (statuses.includes("flaky") || spec.status === "flaky") {
    flaky.push({
      file: spec.file ?? "",
      title: spec.title ?? "",
      project: spec.tests?.[0]?.projectName ?? "",
      retries: Math.max(...tests.map((entry) => (entry.results ?? []).length), 1) - 1,
    });
  }
}

const total = executed.length;
const rate = total === 0 ? 0 : (flaky.length / total) * 100;
const passed = rate <= maxPercent;

const output = {
  version: 1,
  kind: "flake",
  generatedAt: new Date().toISOString(),
  report: path.relative(ROOT, reportFile).replace(/\\/g, "/"),
  total,
  flaky: flaky.length,
  rate: Number(rate.toFixed(2)),
  maxPercent,
  passed,
  failures: flaky,
};

const outDir = path.join(ROOT, "qa", "reports");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "flake.json");
fs.writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`);

const summary = [
  `### Flake report`,
  ``,
  `- Executed tests: ${total}`,
  `- Flaky tests: ${flaky.length}`,
  `- Flake rate: ${rate.toFixed(2)}% (budget ${maxPercent}%)`,
  ...flaky.slice(0, 20).map((entry) => `- ${entry.file} :: ${entry.title} (${entry.project})`),
  ``,
];

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join("\n")}\n`);
} else {
  console.log(summary.join("\n"));
}

console.log(`wrote ${path.relative(ROOT, outFile)}`);

if (!passed) {
  console.error(
    `${flaky.length}/${total} tests were flaky (${rate.toFixed(2)}% > ${maxPercent}%). ` +
      "Open a flaky issue and quarantine the test.",
  );
  process.exit(1);
}
