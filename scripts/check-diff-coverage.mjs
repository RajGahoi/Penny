#!/usr/bin/env node
/**
 * Diff coverage: only the lines this branch adds or changes must be covered, at 90% by default.
 * Measuring the whole file would fail a one-line fix in a large, partly covered module, which is
 * not what a diff gate is for.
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

function diffText() {
  try {
    return execFileSync("git", ["diff", "--unified=0", "--no-color", base, "--", "src"], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch {
    console.error(`Could not diff against ${base}. Pass --base <ref>.`);
    process.exit(2);
  }
}

/** Added line numbers per file, parsed from zero-context hunks. */
function changedLines(diff) {
  const byFile = new Map();
  let current = null;

  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ b/")) {
      current = line.slice("+++ b/".length);
      if (!byFile.has(current)) byFile.set(current, new Set());
      continue;
    }
    if (line.startsWith("+++ ") || line.startsWith("--- ")) continue;
    if (!current) continue;

    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk) continue;
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    for (let n = start; n < start + count; n++) byFile.get(current).add(n);
  }

  return byFile;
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
      current = path.relative(ROOT, path.resolve(ROOT, line.slice(3))).replace(/\\/g, "/");
      coverage.set(current, new Map());
    } else if (line.startsWith("DA:") && current) {
      const [lineNo, count] = line.slice(3).split(",");
      coverage.get(current).set(Number(lineNo), Number(count));
    } else if (line === "end_of_record") {
      current = null;
    }
  }
  return coverage;
}

const coverage = readLcov(path.join(ROOT, "coverage", "lcov.info"));
const changed = changedLines(diffText());
const measured = [];
const skipped = [];

for (const [file, lines] of changed) {
  if (!/\.(ts|tsx)$/.test(file)) continue;
  const fileLines = coverage.get(file);
  if (!fileLines || fileLines.size === 0) {
    skipped.push(file);
    continue;
  }

  let hit = 0;
  let total = 0;
  for (const line of lines) {
    const count = fileLines.get(line);
    if (count === undefined) continue; // a comment, a blank line or a type-only line
    total += 1;
    if (count > 0) hit += 1;
  }
  if (total === 0) {
    skipped.push(file);
    continue;
  }
  measured.push({ file, hit, total, percent: (hit / total) * 100 });
}

for (const row of measured) {
  console.log(`${row.percent.toFixed(1)}%  ${row.file}  (${row.hit}/${row.total} changed lines)`);
}
if (skipped.length)
  console.log(`not measured (not executable or outside coverage): ${skipped.join(", ")}`);

const failures = measured.filter((row) => row.percent < THRESHOLD);
if (failures.length) {
  console.error(
    `Diff coverage below ${THRESHOLD}% in ${failures.length} file(s). Add tests for the changed lines.`,
  );
  process.exit(1);
}

console.log(`diff coverage OK (${measured.length} changed file(s), threshold ${THRESHOLD}%)`);
