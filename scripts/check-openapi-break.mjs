#!/usr/bin/env node
/**
 * Breaking-change gate for the API surface. CI saves the base branch document and compares it
 * with the generated one here.
 *
 *   node scripts/check-openapi-break.mjs --base docs/api/openapi.base.json
 */
import fs from "node:fs";
import path from "node:path";
import openapiDiff from "openapi-diff";

const { diffSpecs } = openapiDiff;

const args = process.argv.slice(2);
const index = args.indexOf("--base");
if (index < 0) {
  console.error("Usage: node scripts/check-openapi-break.mjs --base <old-openapi.json>");
  process.exit(2);
}

const ROOT = path.resolve(import.meta.dirname, "..");
const baseFile = path.resolve(ROOT, args[index + 1]);
const nextFile = path.join(ROOT, "docs", "api", "openapi.json");

for (const file of [baseFile, nextFile]) {
  if (!fs.existsSync(file)) {
    console.error(`Missing spec: ${file}`);
    process.exit(2);
  }
}

const result = await diffSpecs({
  sourceSpec: {
    content: fs.readFileSync(baseFile, "utf8"),
    location: baseFile,
    format: "openapi3",
  },
  destinationSpec: {
    content: fs.readFileSync(nextFile, "utf8"),
    location: nextFile,
    format: "openapi3",
  },
});

const breaking = result.breakingDifferences ?? [];
for (const difference of breaking) {
  console.error(`${difference.action} ${difference.code} ${difference.entity ?? ""}`);
}
if (breaking.length) {
  console.error(
    `${breaking.length} breaking API differences. Remove them or mark the change as deliberate in the PR.`,
  );
  process.exit(1);
}

console.log(
  `no breaking API differences (${(result.nonBreakingDifferences ?? []).length} non-breaking)`,
);
