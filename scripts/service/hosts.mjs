import fs from "node:fs";
import { systemBin } from "../lib/system-bin.mjs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { HOST, FRIENDLY_HOST } from "./paths.mjs";

export const MARKER_START = "# >>> penny (managed) >>>";
export const MARKER_END = "# <<< penny <<<";
export const MANAGED_LINE = `${HOST}\t${FRIENDLY_HOST}`;

export function hostsFilePath() {
  if (process.platform === "win32") {
    const sysroot = process.env.SystemRoot ?? "C:\\Windows";
    return path.join(sysroot, "System32", "drivers", "etc", "hosts");
  }
  return "/etc/hosts";
}

export function buildManagedBlock(eol = os.EOL) {
  return [
    MARKER_START,
    `# Added by Penny (scripts/service). Resolves ${FRIENDLY_HOST} to loopback.`,
    "# Do not edit between markers; `npm run service:uninstall` removes them.",
    MANAGED_LINE,
    MARKER_END,
  ].join(eol);
}

export function hasAnyBlock(content) {
  return content.includes(MARKER_START);
}

/**
 * Removes the managed block. A start marker without an end marker is still a Penny block:
 * it is removed through the end of the file (and reported), instead of claiming it was
 * removed while leaving the orphaned host line behind.
 */
export function stripBlock(content, startMarker, endMarker) {
  const start = content.indexOf(startMarker);
  if (start === -1) return { content, malformed: false };
  const end = content.indexOf(endMarker, start);
  if (end === -1) return { content: content.slice(0, start), malformed: true };
  return {
    content: content.slice(0, start) + content.slice(end + endMarker.length),
    malformed: false,
  };
}

export function stripManagedBlock(content) {
  if (!hasAnyBlock(content)) return content;
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  let trimmed = content;
  // A duplicated or interrupted block must not survive one pass and come back on the next install.
  while (hasAnyBlock(trimmed)) {
    const next = stripBlock(trimmed, MARKER_START, MARKER_END).content;
    if (next === trimmed) break;
    trimmed = next;
  }
  trimmed = trimmed.replace(/(?:\r?\n){3,}/g, eol + eol);
  if (trimmed !== "" && !trimmed.endsWith(eol)) trimmed += eol;
  return trimmed;
}

function readCurrent() {
  const p = hostsFilePath();
  if (!fs.existsSync(p)) return { path: p, content: "" };
  return { path: p, content: fs.readFileSync(p, "utf-8") };
}

export function hasManagedBlock() {
  const { content } = readCurrent();
  return hasAnyBlock(content);
}

function writeWithPrivilege(targetPath, newContent) {
  if (process.platform === "win32") {
    return writeWindows(targetPath, newContent);
  }
  return writeUnix(targetPath, newContent);
}

function writeUnix(targetPath, newContent) {
  const tmp = path.join(os.tmpdir(), `penny-hosts-${process.pid}.tmp`);
  fs.writeFileSync(tmp, newContent, { mode: 0o644 });
  try {
    console.log(`Updating ${targetPath} (requires sudo for this step only).`);
    const r = spawnSync(systemBin("sudo"), [systemBin("cp"), tmp, targetPath], {
      stdio: "inherit",
    });
    if (r.status !== 0) {
      throw new Error(`sudo cp failed (exit ${r.status}). Hosts file not modified.`);
    }
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // best-effort cleanup
    }
  }
}

function writeWindows(targetPath, newContent) {
  try {
    fs.writeFileSync(targetPath, newContent);
    return;
  } catch (err) {
    throw new Error(
      `Cannot write ${targetPath}: ${err instanceof Error ? err.message : err}.\n` +
        "Re-run this command from an Administrator PowerShell:\n" +
        '  Start-Process powershell -Verb RunAs -ArgumentList "-NoExit","-Command","cd \\"' +
        process.cwd() +
        '\\"; npm run service:install"',
    );
  }
}

export function hasCurrentBlock(content) {
  if (!content.includes(MARKER_START)) return false;
  const start = content.indexOf(MARKER_START);
  const end = content.indexOf(MARKER_END, start);
  if (end === -1) return false;
  const block = content.slice(start, end + MARKER_END.length);
  return block.includes(MANAGED_LINE);
}

export function addManagedBlock() {
  const { path: p, content } = readCurrent();
  const isWindows = process.platform === "win32";

  if (!isWindows) {
    // macOS and Linux resolve *.localhost natively (macOS via the system
    // resolver, Linux via nsswitch `myhostname`). No hosts entry needed.
    // If an old managed block is still present, strip it so the old
    // hostname stops resolving (avoids stale bookmarks hitting a slow mDNS
    // detour or the now-wrong loopback line).
    if (!hasAnyBlock(content)) {
      return false;
    }
    const newContent = stripManagedBlock(content);
    writeWithPrivilege(p, newContent);
    return true;
  }

  // Windows: write/refresh the managed block.
  if (hasCurrentBlock(content)) {
    console.log(`Hosts file already has the penny block. No changes.`);
    return false;
  }

  const stripped = stripManagedBlock(content);
  const block = buildManagedBlock();
  const base = stripped.endsWith("\n") || stripped === "" ? stripped : stripped + os.EOL;
  const newContent = base + block + os.EOL;

  console.log(`Will append these lines to ${p}:`);
  console.log("---");
  console.log(block);
  console.log("---");

  writeWithPrivilege(p, newContent);
  return true;
}

export function removeManagedBlock() {
  const { path: p, content } = readCurrent();
  if (!hasAnyBlock(content)) {
    console.log(`No penny block found in ${p}. Nothing to remove.`);
    return false;
  }
  if (content.indexOf(MARKER_END, content.indexOf(MARKER_START)) === -1) {
    console.warn(
      `The penny block in ${p} has no end marker; removing it through the end of the file.`,
    );
  }

  const newContent = stripManagedBlock(content);
  writeWithPrivilege(p, newContent);
  return true;
}
