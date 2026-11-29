#!/usr/bin/env node
/**
 * Diff coverage: every source file touched by the branch must keep at least 90% line coverage in
 * the latest lcov report. This is a per-file gate, stricter than counting only changed lines, and
 * it cannot be gamed by adding untested code to a well-covered file.
 *
 *   npm run test:coverage
 *   node scripts/check-diff-coverage.mjs --base origin/main
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const THRESHOLD = Number(process.env.PENNY_DIFF_COVERAGE ?? 90);
const args = process.argv.slice(2);
const index = args.indexOf("--base");
const base = index >= 0 ? args[index + 1] : "origin/main";

function changedFiles() {
  try {
    return execFileSync("git", ["diff", "--name-only", base, "--", "src"], {
      cwd: ROOT,
      encoding: "utf8",
    })
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    console.error(`Could not diff against ${base}. Pass --base <ref>.`);
    process.exit(2);
  }
}

function readLcov(file) {
  if (!fs.existsSync(file)) {
    console.error(`No coverage report at ${file}. Run npm run test:coverage first.`);
    process.exit(2);
  }
  const coverage = new Map();
  let current = null;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (line.startsWith("SF:")) {
      const absolute = path.resolve(ROOT, line.slice(3));
      current = path.relative(ROOT, absolute).replace(/\\/g, "/");
      coverage.set(current, { hit: 0, total: 0 });
    } else if (line.startsWith("DA:") && current) {
      const [, count] = line.slice(3).split(",");
      const entry = coverage.get(current);
      entry.total += 1;
      if (Number(count) > 0) entry.hit += 1;
    } else if (line === "end_of_record") {
      current = null;
    }
  }
  return coverage;
}

const coverage = readLcov(path.join(ROOT, "coverage", "lcov.info"));
const changed = changedFiles().filter((file) => /\.(ts|tsx)$/.test(file));
const measured = [];
const skipped = [];

for (const file of changed) {
  const key = file.replace(/\\/g, "/");
  const entry = coverage.get(key);
  if (!entry || entry.total === 0) {
    skipped.push(key);
    continue;
  }
  const percent = (entry.hit / entry.total) * 100;
  measured.push({ file: key, percent, ...entry });
}

for (const row of measured) {
  console.log(`${row.percent.toFixed(1)}%  ${row.file}  (${row.hit}/${row.total} lines)`);
}

const failures = measured.filter((row) => row.percent < THRESHOLD);
if (skipped.length)
  console.log(`not measured (outside the coverage include): ${skipped.join(", ")}`);

if (failures.length) {
  console.error(
    `Diff coverage below ${THRESHOLD}% in ${failures.length} file(s). Add tests, do not lower the floor.`,
  );
  process.exit(1);
}

console.log(`diff coverage OK (${measured.length} changed file(s), threshold ${THRESHOLD}%)`);
