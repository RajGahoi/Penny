#!/usr/bin/env node
// Lists the files below the coverage floor, worst first, with an owner to route the work.
// Reads the two Vitest json-summary reports; no numbers are hand-maintained.

import fs from "node:fs";
import path from "node:path";

const DEFAULTS = {
  server: "coverage/coverage-summary.json",
  components: "coverage/components/coverage-summary.json",
};
const args = process.argv.slice(2);
const json = args.includes("--json");
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const lineFloor = Number(argValue("--lines", "90"));
const branchFloor = Number(argValue("--branches", "85"));
const top = args.includes("--all") ? Infinity : Number(argValue("--top", "50"));

function ownerOf(file) {
  const p = file.replace(/\\/g, "/");
  if (p.startsWith("src/components/")) return "@ui";
  if (p.startsWith("src/hooks/")) return "@ui";
  if (p.startsWith("src/server/bot/")) return "@bot";
  if (p.startsWith("src/server/jobs/")) return "@jobs";
  if (p.startsWith("src/server/pension")) return "@pension";
  if (p.startsWith("src/server/scrapers/")) return "@scrapers";
  if (p.includes("/markets/")) return "@markets";
  if (p.includes("/update/")) return "@release";
  if (p.endsWith("src/lib/api.ts")) return "@api";
  if (p.includes("/import/")) return "@import";
  if (p.includes("/sync/")) return "@sync";
  if (p.includes("/queries/")) return "@data";
  return "@core";
}

function load(file, label) {
  if (!fs.existsSync(file)) return { label, report: file, missing: true, files: [] };
  const summary = JSON.parse(fs.readFileSync(file, "utf8"));
  const files = [];
  for (const [key, value] of Object.entries(summary)) {
    if (key === "total") continue;
    // A declaration-only file has no executable line or branch to cover.
    if ((value.lines?.total ?? 0) === 0 && (value.branches?.total ?? 0) === 0) continue;
    const filePath = path.relative(process.cwd(), key).replace(/\\/g, "/");
    const lines = value.lines?.pct ?? 0;
    const branches = value.branches?.pct ?? 0;
    if (lines >= lineFloor && branches >= branchFloor) continue;
    files.push({
      file: filePath,
      owner: ownerOf(filePath),
      lines: Number(lines),
      branches: Number(branches),
      missingLines: Math.round(((value.lines?.total ?? 0) * (100 - lines)) / 100),
      missingBranches: Math.round(((value.branches?.total ?? 0) * (100 - branches)) / 100),
    });
  }
  files.sort(
    (a, b) =>
      b.missingLines + b.missingBranches - (a.missingLines + a.missingBranches) ||
      a.file.localeCompare(b.file),
  );
  const total = summary.total ?? {};
  return {
    label,
    report: file,
    missing: false,
    floor: { lines: lineFloor, branches: branchFloor },
    total: {
      lines: total.lines?.pct ?? null,
      branches: total.branches?.pct ?? null,
      statements: total.statements?.pct ?? null,
      functions: total.functions?.pct ?? null,
    },
    files,
  };
}

const reports = [load(DEFAULTS.server, "server"), load(DEFAULTS.components, "components")];

if (json) {
  console.log(
    JSON.stringify({ floor: { lines: lineFloor, branches: branchFloor }, reports }, null, 2),
  );
} else {
  for (const report of reports) {
    console.log(`\n${report.label}: ${report.report}`);
    if (report.missing) {
      console.log(`  missing report (run the ${report.label} coverage command first)`);
      continue;
    }
    if (!report.files.length) {
      console.log(`  every file meets ${lineFloor}/${branchFloor}`);
      continue;
    }
    console.log(
      `  below ${lineFloor}/${branchFloor}: ${report.files.length} file(s); total ${report.total.lines}/${report.total.branches}`,
    );
    const shown = report.files.slice(0, top);
    for (const f of shown) {
      console.log(
        `  ${String(f.lines).padStart(5)}/${String(f.branches).padEnd(5)} ` +
          `(-${f.missingLines} lines, -${f.missingBranches} branches) ${f.owner}  ${f.file}`,
      );
    }
    if (report.files.length > shown.length) {
      console.log(`  ... ${report.files.length - shown.length} more (use --top N or --all)`);
    }
  }
}

if (args.includes("--fail")) {
  const below = reports.some((r) =>
    r.files.some((f) => f.lines < lineFloor || f.branches < branchFloor),
  );
  process.exitCode = below ? 1 : 0;
}
