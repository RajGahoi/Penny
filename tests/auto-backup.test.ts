import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let lib: typeof import("@/server/lib/auto-backup");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "penny-autobk-"));
beforeAll(async () => {
  process.env.PENNY_DATA_DIR = path.join(root, "data");
  lib = await import("@/server/lib/auto-backup");
});

describe("automatic backup", () => {
  it("is due when never run or the period passed", () => {
    const now = Date.parse("2026-11-21T10:00:00Z");
    expect(lib.backupDue(null, "daily", now)).toBe(true);
    expect(lib.backupDue("2026-11-20T10:30:00Z", "daily", now)).toBe(true); // an hour early is fine
    expect(lib.backupDue("2026-11-21T05:00:00Z", "daily", now)).toBe(false);
    expect(lib.backupDue("2026-11-18T10:00:00Z", "weekly", now)).toBe(false);
  });

  it("prunes only its own files beyond the newest few", () => {
    const names = [
      "notes.txt",
      ...Array.from(
        { length: 9 },
        (_, i) => `penny-backup-2026-11-${String(10 + i).padStart(2, "0")}-08-00.pennybak`,
      ),
    ];
    expect(lib.backupsToPrune(names, 7)).toEqual([
      "penny-backup-2026-11-10-08-00.pennybak",
      "penny-backup-2026-11-11-08-00.pennybak",
    ]);
  });

  it("needs a passphrase, then writes an encrypted backup that restores", async () => {
    const dir = path.join(root, "drive", "Penny backups");
    expect(() => lib.updateAutoBackupConfig({ enabled: true })).toThrow("noPassphrase");
    expect(() => lib.updateAutoBackupConfig({ passphrase: "short" })).toThrow("weakPassphrase");
    lib.updateAutoBackupConfig({ passphrase: "correct horse battery", dir, enabled: true });
    const c = lib.runAutoBackup();
    expect(c.status).toBe("ok");
    const file = fs.readdirSync(dir).find((f) => f.endsWith(".pennybak"))!;
    const bytes = fs.readFileSync(path.join(dir, file));
    expect(bytes.subarray(0, 8).toString()).toBe("PENNYBK2");
    const { readBackup } = await import("@/server/lib/portable-backup");
    expect(() => readBackup(bytes, "wrong passphrase!!")).toThrow();
    expect(readBackup(bytes, "correct horse battery").format).toBe(1);
    expect(JSON.stringify(lib.getAutoBackupConfig())).not.toContain("correct horse");
  });

  it("a failed run leaves a readable error and its time; the next good run clears it", () => {
    const good = lib.getAutoBackupConfig().dir;
    // A folder that cannot be created: its parent is a file.
    const blocker = path.join(root, "blocker");
    fs.writeFileSync(blocker, "");
    lib.updateAutoBackupConfig({ dir: path.join(blocker, "backups") });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = lib.runAutoBackup();
    expect(quiet).toHaveBeenCalled(); // logged, not swallowed
    quiet.mockRestore();
    expect(failed.status).toBe("error");
    expect(failed.error).toBeTruthy();
    expect(Number.isNaN(Date.parse(failed.errorAt!))).toBe(false);
    expect(lib.getAutoBackupConfig()).toMatchObject({ status: "error", errorAt: failed.errorAt });

    lib.updateAutoBackupConfig({ dir: good });
    expect(lib.runAutoBackup()).toMatchObject({ status: "ok", error: null, errorAt: null });
  });

  it("PENNY_BACKUP_DIR wins over the saved folder and writes owner-only files", () => {
    const savedDir = path.join(root, "saved-backups");
    const envDir = path.join(root, "env-backups");
    lib.updateAutoBackupConfig({ dir: savedDir });
    try {
      process.env.PENNY_BACKUP_DIR = envDir;
      expect(lib.getAutoBackupConfig().dir).toBe(path.resolve(envDir));
      const config = lib.runAutoBackup();
      expect(config.status).toBe("ok");
      const file = path.join(envDir, fs.readdirSync(envDir)[0]);
      if (process.platform !== "win32") {
        expect(fs.statSync(envDir).mode & 0o777).toBe(0o700);
        expect(fs.statSync(file).mode & 0o777).toBe(0o600);
      }
      process.env.PENNY_BACKUP_DIR = "relative/folder";
      expect(lib.getAutoBackupConfig().dir).toBe(path.resolve(savedDir));
      // A folder chosen while the env var is set is persisted; the env value still wins until removed.
      process.env.PENNY_BACKUP_DIR = envDir;
      const patched = path.join(root, "patched-backups");
      lib.updateAutoBackupConfig({ dir: patched });
      expect(lib.getAutoBackupConfig().dir).toBe(path.resolve(envDir));
      delete process.env.PENNY_BACKUP_DIR;
      expect(lib.getAutoBackupConfig().dir).toBe(path.resolve(patched));
    } finally {
      delete process.env.PENNY_BACKUP_DIR;
    }
  });
});
