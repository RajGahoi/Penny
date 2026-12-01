import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";
import { logEvent } from "@/server/lib/log";
import { redact } from "@/server/lib/redact";

// L6 security: stored text is data. A merchant name from a bank statement may start with a
// spreadsheet formula or carry CRLF; neither may execute in Excel or forge a log line.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "penny-injection-"));
const logFile = path.join(tmp, "events.log");

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(logFile, { force: true });
});

describe("CSV formula injection", () => {
  it("prefixes a cell that a spreadsheet would run as a formula", () => {
    for (const payload of [
      "=cmd|' /C calc'!A0",
      "@SUM(A1:A2)",
      "+HYPERLINK(http://evil.example)",
      "-2+3",
    ]) {
      const csv = toCsv([[payload]]);
      expect(csv.startsWith("'"), payload).toBe(true);
    }
  });

  it("keeps a plain negative amount numeric", () => {
    expect(toCsv([[-84.9]])).toBe("-84.9");
    expect(toCsv([["-84.90"]])).toBe("-84.90");
  });

  it("treats a stored formula as text when read back", () => {
    const payload = "=1+1";
    expect(parseCsv(toCsv([[payload]]))).toEqual([[`'${payload}`]]);
  });
});

describe("log injection", () => {
  it("writes one JSON line even when the message carries CRLF and a forged prefix", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent(
      "statement",
      { description: 'ok\r\nINFO forged entry\r\n{"event":"admin"}', token: "secret-token" },
      logFile,
    );

    const content = fs.readFileSync(logFile, "utf8");
    const lines = content.trimEnd().split("\n");
    expect(lines).toHaveLength(1);

    // JSON.stringify escapes the CRLF inside the value, so the forged text stays data in the
    // same record instead of becoming a second log line.
    const entry = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(String(entry.description)).toContain("INFO forged entry");
    expect(entry.token).toBe("[redacted]");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("redacts secrets before they reach the line", () => {
    const message = redact("password=hunter2 Authorization: Bearer sk-abcdefghijklmnop");
    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("sk-abcdefghijklmnop");
  });
});
