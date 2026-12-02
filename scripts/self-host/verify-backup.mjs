#!/usr/bin/env node
/**
 * Verify a real PENNYBK2 `.pennybak` file: decrypt it, open the embedded database, run
 * quick_check and foreign_key_check, and report row counts. This is the check that
 * `restore:drill` does not do, because the drill builds a synthetic PENNYBK1 fixture.
 *
 *   PENNY_BACKUP_PASSPHRASE=... node scripts/self-host/verify-backup.mjs --backup /backups/x.pennybak
 *
 * The passphrase is read from the environment or a hidden TTY prompt. It is never accepted as an
 * argument and is never printed.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";

const MAGIC_V2 = Buffer.from("PENNYBK2");
const MAGIC_V1 = Buffer.from("PENNYBK1");
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const LOG_N_MIN = 15;
const LOG_N_MAX = 20;
const SQLITE_HEADER = Buffer.from("SQLite format 3\u0000");

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function die(message) {
  console.error(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function derive(passphrase, salt, logN) {
  return crypto.scryptSync(passphrase, salt, 32, {
    N: 2 ** logN,
    r: 8,
    p: 1,
    maxmem: 256 * 2 ** logN * 8,
  });
}

function decrypt(file, passphrase) {
  const magic = file.subarray(0, MAGIC_V2.length);
  const v2 = magic.equals(MAGIC_V2);
  if (!v2 && !magic.equals(MAGIC_V1)) throw new Error("badFile");
  const start = MAGIC_V2.length + (v2 ? 1 : 0);
  const logN = v2 ? file[MAGIC_V2.length] : 15;
  const header = start + SALT_BYTES + IV_BYTES + TAG_BYTES;
  if (file.length <= header || logN < LOG_N_MIN || logN > LOG_N_MAX) throw new Error("badFile");
  const salt = file.subarray(start, start + SALT_BYTES);
  const iv = file.subarray(start + SALT_BYTES, start + SALT_BYTES + IV_BYTES);
  const tag = file.subarray(start + SALT_BYTES + IV_BYTES, header);
  const body = file.subarray(header);
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", derive(passphrase, salt, logN), iv, {
      authTagLength: 16,
    });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]);
  } catch {
    throw new Error("badPassphrase");
  }
}

async function askHidden(label) {
  if (!process.stdin.isTTY) die("Set PENNY_BACKUP_PASSPHRASE (no TTY for a prompt).");
  process.stdout.write(label);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const chars = [];
  return new Promise((resolve) => {
    const onData = (chunk) => {
      for (const char of chunk.toString("utf8")) {
        if (char === "\r" || char === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(chars.join(""));
          return;
        }
        if (char === "\u0003") {
          process.stdout.write("\n");
          process.exit(1);
        }
        if (char === "\u007f" || char === "\b") chars.pop();
        else chars.push(char);
      }
    };
    process.stdin.on("data", onData);
  });
}

const backupPath = arg("--backup");
if (!backupPath) die("Usage: verify-backup.mjs --backup <file.pennybak> [--expect-transactions N]");
const expected = arg("--expect-transactions");
if (expected !== undefined && !/^\d+$/.test(expected))
  die("--expect-transactions must be a number.");

let passphrase = process.env.PENNY_BACKUP_PASSPHRASE ?? "";
if (!passphrase) passphrase = await askHidden("Backup passphrase (input hidden): ");
if (passphrase.length < 8) die("The passphrase is too short.");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "penny-verify-backup-"));
try {
  const file = fs.readFileSync(backupPath);
  const plain = decrypt(file, passphrase);
  const payload = JSON.parse(plain.toString("utf8"));
  if (payload?.format !== 1 || typeof payload.database !== "string") throw new Error("badPayload");
  const database = Buffer.from(payload.database, "base64");
  if (!database.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER))
    throw new Error("notSQLite");
  const dbFile = path.join(work, "penny.db");
  fs.writeFileSync(dbFile, database, { mode: 0o600 });
  const db = new Database(dbFile, { readonly: true, fileMustExist: true });
  try {
    const quick = db.pragma("quick_check", { simple: true });
    if (quick !== "ok") throw new Error(`quick_check: ${quick}`);
    const foreign = db.pragma("foreign_key_check");
    if (foreign.length > 0) throw new Error(`foreign_key_check: ${foreign.length}`);
    const transactions = db.prepare("SELECT COUNT(*) AS n FROM transactions").get().n;
    const migrations = db.prepare("SELECT COUNT(*) AS n FROM _migrations").get().n;
    if (expected !== undefined && transactions !== Number(expected))
      throw new Error(`transactions ${transactions} != expected ${expected}`);
    console.log(
      JSON.stringify(
        {
          ok: true,
          backup: path.basename(backupPath),
          createdAt: payload.createdAt ?? null,
          appVersion: payload.appVersion ?? null,
          hasEncryptionKey: typeof payload.encryptionKey === "string",
          transactions,
          migrations,
        },
        null,
        2,
      ),
    );
  } finally {
    db.close();
  }
} catch (error) {
  console.error(
    JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }),
  );
  process.exitCode = 1;
} finally {
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
