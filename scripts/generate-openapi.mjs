#!/usr/bin/env node
/**
 * Writes docs/api/openapi.json from the route policy. `--check` fails instead of writing, so CI
 * catches a route or policy change that was not regenerated.
 *
 *   node scripts/generate-openapi.mjs [--check]
 */
import fs from "node:fs";
import path from "node:path";
import { buildOpenApi } from "./openapi/build.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = path.join(ROOT, "docs", "api", "openapi.json");
const check = process.argv.includes("--check");

const ROUTE_POLICIES = JSON.parse(
  fs.readFileSync(path.join(ROOT, "tests", "fixtures", "route-policy.json"), "utf8"),
);
const text = `${JSON.stringify(buildOpenApi(ROUTE_POLICIES), null, 2)}\n`;

if (check) {
  const current = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, "utf8") : "";
  // A Windows checkout may materialise the file with CRLF; the generated document is always LF.
  const normalize = (value) => value.replace(/\r\n/g, "\n");
  if (normalize(current) !== normalize(text)) {
    console.error("docs/api/openapi.json is stale. Run `npm run docs:openapi` and commit it.");
    process.exit(1);
  }
  console.log("OpenAPI document is current");
} else {
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, text);
  console.log(`wrote ${path.relative(ROOT, TARGET)}`);
}
