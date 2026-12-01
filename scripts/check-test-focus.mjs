#!/usr/bin/env node
/**
 * Refuses a weakened test suite: a committed `.only` hides every other test in the file, and a new
 * unconditional `.skip` or `.todo` hides a missing assertion. A conditional skip with an explicit
 * reason is a legitimate platform guard; an unconditional one needs a quarantine issue.
 *
 *   node scripts/check-test-focus.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const ROOTS = [path.join(ROOT, "tests"), path.join(ROOT, "e2e")];
const EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".mjs"]);
const QUARANTINE = /\/\/\s*quarantine:\s*#\d+/i;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const failures = [];

for (const file of ROOTS.flatMap(walk)) {
  const relative = path.relative(ROOT, file).replace(/\\/g, "/");
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);

  lines.forEach((line, index) => {
    // Comments and string literals are not test declarations.
    const code = line.replace(/\/\/.*$/, "").replace(/`[^`]*`/g, "``");
    const location = `${relative}:${index + 1}`;

    if (/\.only\s*\(/.test(code)) {
      failures.push(`${location}: .only is not allowed in a committed test`);
      return;
    }
    if (!/\.(skip|todo)\s*\(/.test(code)) return;

    const clean = lines[index].replace(/\/\/.*$/, "");
    const previous = index > 0 ? lines[index - 1] : "";
    if (QUARANTINE.test(lines[index]) || QUARANTINE.test(previous)) return;

    const inside = clean.slice(clean.indexOf("(") + 1, clean.lastIndexOf(")"));
    // test.skip(isMobile, "reason") and test.skipIf(condition) are guards, not hidden tests.
    // test.skip("title", fn) and describe.skip("suite", fn) are static declarations, not guards.
    const staticDeclaration = /^\s*["'`]/.test(inside);
    const guarded =
      /\.skip\s*\(/.test(clean) &&
      /,/.test(inside) &&
      /"[^"]+"/.test(inside) &&
      !/^\s*true\s*,/.test(inside) &&
      !staticDeclaration;
    if (guarded) return;

    failures.push(
      `${location}: unconditional .skip/.todo needs a reason or "// quarantine: #issue"`,
    );
  });
}

if (failures.length) {
  console.error(failures.join("\n"));
  console.error(
    `${failures.length} weakened test declaration(s). Remove .only and justify every skip in the PR.`,
  );
  process.exit(1);
}

console.log("test focus OK (no .only, no unexplained .skip/.todo)");
