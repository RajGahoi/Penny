import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// L5 chaos: a full disk must not be reported as a successful restore. The staged write is the first
// thing that touches the disk, so a failure there leaves the live database exactly as it was.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-disk-chaos-"));
const PASSPHRASE = "chaos disk passphrase";

let getDb: typeof import("@/server/db").getDb;
let closeDb: typeof import("@/server/db").closeDb;
let createBackup: typeof import("@/server/lib/portable-backup").createBackup;
let applyBackup: typeof import("@/server/lib/portable-backup").applyBackup;

beforeAll(async () => {
  ({ getDb, closeDb } = await import("@/server/db"));
  ({ createBackup, applyBackup } = await import("@/server/lib/portable-backup"));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("backup write failure", () => {
  it("throws instead of reporting a partial restore, and keeps the old database", () => {
    getDb()
      .prepare(
        "INSERT INTO access_attempts(username,failures,blocked_until) VALUES ('disk-marker',1,0)",
      )
      .run();
    const { bytes } = createBackup(PASSPHRASE);
    getDb().prepare("DELETE FROM access_attempts WHERE username='disk-marker'").run();

    const original = fs.writeFileSync.bind(fs);
    const spy = vi.spyOn(fs, "writeFileSync").mockImplementation(((
      file: fs.PathLike,
      data: string | NodeJS.ArrayBufferView,
      options?: fs.WriteFileOptions,
    ) => {
      if (String(file).endsWith(".restore-tmp")) {
        throw Object.assign(new Error("ENOSPC: no space left on device"), { code: "ENOSPC" });
      }
      return original(file, data, options);
    }) as typeof fs.writeFileSync);

    expect(() => applyBackup(bytes, PASSPHRASE)).toThrow(/ENOSPC/);
    expect(spy).toHaveBeenCalled();
    expect(
      (
        getDb()
          .prepare("SELECT COUNT(*) AS n FROM access_attempts WHERE username='disk-marker'")
          .get() as { n: number }
      ).n,
    ).toBe(0);
    expect(getDb().pragma("quick_check", { simple: true })).toBe("ok");
  });
});

afterAll(() => {
  closeDb?.();
});
