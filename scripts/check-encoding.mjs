#!/usr/bin/env node
/**
 * Refuses text that was decoded with the wrong code page: a U+FFFD replacement character or a
 * typical UTF-8-read-as-Windows-1252 sequence. These render as visible garbage in the UI and in
 * release notes, and they hide the intended character from search.
 *
 *   node scripts/check-encoding.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const EXCLUDED_DIRS = new Set([
  ".git",
  ".next",
  ".next-demo",
  "node_modules",
  "coverage",
  "test-results",
  "playwright-report",
  "data",
  "dist-desktop",
  ".load-data",
  ".data",
]);
const EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".sql",
  ".yml",
  ".yaml",
  ".css",
  ".html",
  ".txt",
]);
// Literal sequences produced when UTF-8 bytes are decoded as Windows-1252 / Latin-1.
const MOJIBAKE = ["â€", "Ã¢", "Ã©", "Ã¨", "Ã­", "Ã³", "Ãº", "Ã±", "Ã¼", "Ã¤", "Ã¶", "ÃŸ"];

// Hebrew UTF-8 read as Windows-1252 starts with the multiplication sign followed by a Windows-1252
// punctuation/control byte: "×’×ž×œ" is "גמל". A close icon "×</button>" and "1.5×." are not
// mojibake, so only the Windows-1252 special range is matched.
const HEBREW_MOJIBAKE = /×[\u0080-\u009f\u2018-\u201e\u0152\u0153\u0161\u0160\u0178\u017e]/;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (EXTENSIONS.has(path.extname(entry.name)) && entry.name !== "package-lock.json") {
      out.push(full);
    }
  }
  return out;
}

const failures = [];

for (const file of walk(ROOT)) {
  const relative = path.relative(ROOT, file).replace(/\\/g, "/");
  // The detector lists the sequences it looks for, so it would always fail on itself.
  if (relative === "scripts/check-encoding.mjs") continue;
  const text = fs.readFileSync(file, "utf8");
  text.split(/\r?\n/).forEach((line, index) => {
    const location = `${relative}:${index + 1}`;
    if (line.includes("\uFFFD")) {
      failures.push(`${location}: U+FFFD replacement character`);
      return;
    }
    const bad = MOJIBAKE.find((sequence) => line.includes(sequence));
    if (bad) failures.push(`${location}: mojibake sequence ${JSON.stringify(bad)}`);
    else if (HEBREW_MOJIBAKE.test(line))
      failures.push(`${location}: Hebrew mojibake (UTF-8 read as Windows-1252)`);
  });
}

if (failures.length) {
  console.error(failures.join("\n"));
  console.error(
    `${failures.length} line(s) contain a decoding error. Save the file as UTF-8 and replace the broken characters.`,
  );
  process.exit(1);
}

console.log("encoding OK (no replacement characters or mojibake)");
