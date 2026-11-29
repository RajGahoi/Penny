import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { restorePathFor } from "@/server/lib/portable-backup";

// L6 security: a restore writes files named inside the backup. A crafted backup must never escape
// the two folders Penny owns, on POSIX or Windows separators.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "penny-paths-"));

describe("backup restore paths", () => {
  it("maps a normal receipts or policies file under the data folder", () => {
    expect(restorePathFor(root, "receipts/2026/a.pdf")).toBe(
      path.resolve(root, "receipts", "2026", "a.pdf"),
    );
    expect(restorePathFor(root, "policies/home.pdf")).toBe(
      path.resolve(root, "policies", "home.pdf"),
    );
  });

  it("refuses traversal, absolute paths, empty segments and other top folders", () => {
    for (const rel of [
      "../etc/passwd",
      "receipts/../../etc/passwd",
      "receipts/./a.pdf",
      "receipts//a.pdf",
      "receipts/",
      "/etc/passwd",
      "C:/Windows/System32/config/SAM",
      "backups/receipts/a.pdf",
      "database.sqlite",
      "",
      "receipts\\..\\..\\evil.pdf",
    ]) {
      expect(restorePathFor(root, rel), rel).toBeNull();
    }
  });

  it("refuses a path that resolves through a symlink-like parent escape", () => {
    // Even a name that starts in receipts cannot resolve outside root.
    const outside = path.resolve(root, "..", "evil.pdf");
    expect(
      restorePathFor(root, `receipts/${path.relative(path.join(root, "receipts"), outside)}`),
    ).toBe(null);
  });
});
