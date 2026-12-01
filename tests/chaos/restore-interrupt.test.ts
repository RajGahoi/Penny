import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// L5 chaos: a truncated or corrupt restore must leave the live database usable, and a later attempt
// with the real file must still work. A restore is the one operation that replaces every row.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-restore-chaos-"));
const PASSPHRASE = "chaos restore passphrase";

let getDb: typeof import("@/server/db").getDb;
let closeDb: typeof import("@/server/db").closeDb;
let createBackup: typeof import("@/server/lib/portable-backup").createBackup;
let applyBackup: typeof import("@/server/lib/portable-backup").applyBackup;

beforeAll(async () => {
  ({ getDb, closeDb } = await import("@/server/db"));
  ({ createBackup, applyBackup } = await import("@/server/lib/portable-backup"));
});

afterAll(() => {
  closeDb?.();
});

function markerCount(): number {
  return (
    (
      getDb()
        .prepare("SELECT COUNT(*) AS n FROM access_attempts WHERE username='chaos-marker'")
        .get() as { n: number }
    ).n ?? 0
  );
}

describe("interrupted restore", () => {
  it("rejects a truncated backup, keeps the old data and then restores the real file", () => {
    getDb()
      .prepare(
        "INSERT INTO access_attempts(username,failures,blocked_until) VALUES ('chaos-marker',1,0)",
      )
      .run();
    const { bytes } = createBackup(PASSPHRASE);
    getDb().prepare("DELETE FROM access_attempts WHERE username='chaos-marker'").run();
    expect(markerCount()).toBe(0);

    const truncated = bytes.subarray(0, 12);
    expect(() => applyBackup(truncated, PASSPHRASE)).toThrow(/badFile|badPassphrase/);
    // The failed restore never replaced the live file.
    expect(markerCount()).toBe(0);
    expect(getDb().pragma("quick_check", { simple: true })).toBe("ok");

    const restored = applyBackup(bytes, PASSPHRASE);
    expect(restored.counts.transactions).toBeGreaterThanOrEqual(0);
    expect(markerCount()).toBe(1);
  });
});
