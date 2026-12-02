import "server-only";

import { logError } from "@/server/lib/log";
import fs from "fs";
import os from "os";
import path from "path";
import { getGlobalSetting, setGlobalSetting } from "@/server/db/queries/settings";
import { decrypt, encrypt, isKeyLocked } from "@/server/lib/encryption";
import { createBackup, MIN_PASSPHRASE } from "@/server/lib/portable-backup";
import { validateDir } from "@/server/lib/legacy-export";
import { isBackendActive } from "@/server/lib/backend-mode";

/**
 * Off-computer safety: an encrypted .pennybak written on a schedule into a folder the person picks, typically one
 * Google Drive, OneDrive, Dropbox or iCloud already syncs. The file opens only with the backup passphrase, so the
 * cloud never holds readable data. The passphrase is kept encrypted with the app's own key.
 */
const DAY = 86_400_000;
const PERIOD = { daily: DAY, weekly: 7 * DAY } as const;
export type BackupFrequency = keyof typeof PERIOD;
export const AUTO_BACKUP_KEEP = 7;
const NAME_RE = /^penny-backup-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}\.pennybak$/;
const KEY = "auto_backup";
const SECRET = "auto_backup_secret";

export interface AutoBackupConfig {
  enabled: boolean;
  frequency: BackupFrequency;
  dir: string;
  defaultDir: string;
  hasPassphrase: boolean;
  lastAt: string | null;
  lastFile: string | null;
  status: "ok" | "locked" | "error" | null;
  error: string | null;
  /** When the last failed run happened; cleared by the next good one. */
  errorAt: string | null;
}

export const defaultBackupDir = () => path.join(os.homedir(), "Documents", "Penny backups");

/** An absolute PENNY_BACKUP_DIR wins over the saved folder; an unusable value falls back silently. */
export function backupDirFromEnv(): string | null {
  const raw = process.env.PENNY_BACKUP_DIR?.trim();
  if (!raw) return null;
  try {
    return validateDir(raw);
  } catch {
    return null;
  }
}

/** True when a backup is due: never made, or the period has passed (an hour early is fine, the check is hourly). */
export function backupDue(
  lastAt: string | null,
  frequency: BackupFrequency,
  now = Date.now(),
): boolean {
  return !lastAt || now - Date.parse(lastAt) >= PERIOD[frequency] - 3_600_000;
}

/** Of our own backup files in a folder, the ones beyond the newest `keep` (timestamps sort as text). */
export function backupsToPrune(names: string[], keep = AUTO_BACKUP_KEEP): string[] {
  const ours = names.filter((n) => NAME_RE.test(n)).sort((a, b) => a.localeCompare(b));
  return ours.slice(0, Math.max(0, ours.length - keep));
}

export function getAutoBackupConfig(): AutoBackupConfig {
  let saved: Partial<AutoBackupConfig> = {};
  try {
    saved = JSON.parse(getGlobalSetting(KEY) ?? "{}");
  } catch {
    // Unreadable stored value: start from the default.
  }
  const defaultDir = defaultBackupDir();
  const envDir = backupDirFromEnv();
  return {
    enabled: saved.enabled === true,
    frequency: saved.frequency === "weekly" ? "weekly" : "daily",
    dir: envDir ?? (typeof saved.dir === "string" && saved.dir ? saved.dir : defaultDir),
    defaultDir,
    hasPassphrase: !!getGlobalSetting(SECRET),
    lastAt: saved.lastAt ?? null,
    lastFile: saved.lastFile ?? null,
    status: saved.status ?? null,
    error: saved.error ?? null,
    errorAt: saved.errorAt ?? null,
  };
}

function save(c: AutoBackupConfig) {
  const rest: Record<string, unknown> = {
    enabled: c.enabled,
    frequency: c.frequency,
    lastAt: c.lastAt,
    lastFile: c.lastFile,
    status: c.status,
    error: c.error,
    errorAt: c.errorAt,
  };
  // Do not copy a folder supplied by the environment into the saved settings: removing the
  // environment variable must bring back the folder the person chose in the app. A dir patched
  // while the env var is set is persisted, so that choice survives removing the variable.
  const envDir = backupDirFromEnv();
  if (!envDir) rest.dir = c.dir;
  else if (c.dir && c.dir !== envDir) rest.dir = c.dir;
  else {
    try {
      const previous = JSON.parse(getGlobalSetting(KEY) ?? "{}") as { dir?: unknown };
      if (typeof previous.dir === "string" && previous.dir) rest.dir = previous.dir;
    } catch {
      // An unreadable saved value is replaced by the default on the next read.
    }
  }
  setGlobalSetting(KEY, JSON.stringify(rest));
  return getAutoBackupConfig();
}

function passphrase(): string | null {
  const raw = getGlobalSetting(SECRET);
  if (!raw) return null;
  const d = JSON.parse(raw) as Record<"e" | "i" | "t", string>;
  return decrypt({
    encrypted: Buffer.from(d.e, "base64"),
    iv: Buffer.from(d.i, "base64"),
    authTag: Buffer.from(d.t, "base64"),
  });
}

export function updateAutoBackupConfig(patch: {
  enabled?: boolean;
  frequency?: string;
  dir?: string;
  passphrase?: string;
}) {
  const c = getAutoBackupConfig();
  if (patch.passphrase !== undefined) {
    if (typeof patch.passphrase !== "string" || patch.passphrase.length < MIN_PASSPHRASE)
      throw new Error("weakPassphrase");
    const e = encrypt(patch.passphrase);
    setGlobalSetting(
      SECRET,
      JSON.stringify({
        e: e.encrypted.toString("base64"),
        i: e.iv.toString("base64"),
        t: e.authTag.toString("base64"),
      }),
    );
  }
  if (patch.dir !== undefined) c.dir = validateDir(patch.dir);
  if (patch.frequency !== undefined)
    c.frequency = patch.frequency === "weekly" ? "weekly" : "daily";
  if (patch.enabled !== undefined) {
    if (patch.enabled === true && !getGlobalSetting(SECRET)) throw new Error("noPassphrase");
    c.enabled = patch.enabled === true;
  }
  return save(c);
}

/** Writes one encrypted backup now and keeps the newest few. Locked app → records "locked" instead of failing. */
export function runAutoBackup(): AutoBackupConfig {
  const c = getAutoBackupConfig();
  if (isKeyLocked()) return save({ ...c, status: "locked", error: null, errorAt: null });
  try {
    const secret = passphrase();
    if (!secret) throw new Error("noPassphrase");
    const root = validateDir(c.dir);
    fs.mkdirSync(root, { recursive: true, mode: 0o700 });
    // The folder holds encrypted archives; keep it owner-only even when it already existed.
    try {
      fs.chmodSync(root, 0o700);
    } catch {
      // Windows ignores POSIX modes; the owner-only ACL comes from the profile directory.
    }
    const { bytes, fileName } = createBackup(secret);
    const file = path.join(root, fileName);
    if (path.dirname(file) !== root) throw new Error("outside"); // never write outside the chosen folder
    // Write then rename, so a sync client never uploads a half-written file. The file itself is 0600.
    fs.writeFileSync(`${file}.tmp`, bytes, { mode: 0o600 });
    fs.renameSync(`${file}.tmp`, file);
    for (const old of backupsToPrune(fs.readdirSync(root))) fs.unlinkSync(path.join(root, old));
    return save({
      ...c,
      lastAt: new Date().toISOString(),
      lastFile: file,
      status: "ok",
      error: null,
      errorAt: null,
    });
  } catch (e) {
    logError("auto-backup", e);
    return save({
      ...c,
      status: "error",
      error: e instanceof Error ? e.message.slice(0, 200) : "failed",
      errorAt: new Date().toISOString(),
    });
  }
}

declare global {
  var __autoBackupTimer: ReturnType<typeof setInterval> | undefined;
}

/** Hourly check beside the sync scheduler. */
export function initAutoBackupSchedule() {
  if (globalThis.__autoBackupTimer) clearInterval(globalThis.__autoBackupTimer);
  const tick = () => {
    try {
      // Durable mode: the hourly backup.check job owns local snapshots and portable backups.
      if (isBackendActive()) return;
      const c = getAutoBackupConfig();
      if (c.enabled && backupDue(c.status === "ok" ? c.lastAt : null, c.frequency)) runAutoBackup();
    } catch (e) {
      logError("auto-backup/tick", e);
    }
  };
  globalThis.__autoBackupTimer = setInterval(tick, 3_600_000);
  globalThis.__autoBackupTimer.unref?.();
  // A minute after start, so it never competes with migrations or the first page load.
  setTimeout(tick, 60_000).unref?.();
}
