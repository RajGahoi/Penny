import { describe, expect, it, vi } from "vitest";
import Database from "better-sqlite3";
import { readFileSync, readdirSync } from "node:fs";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));
vi.mock("../src/server/db/index", () => ({ getDb: () => holder.db }));

import { insertTransactions } from "@/server/db/queries/transactions";
import { createAccountResult } from "@/server/db/queries/accounts";

const files = readdirSync("src/server/db/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort();
const before106 = files.filter((f) => f.localeCompare("106_description_source.sql") < 0);

function migrations(upTo: string[]) {
  const db = new Database(":memory:");
  for (const f of upTo) db.exec(readFileSync(`src/server/db/migrations/${f}`, "utf8"));
  return db;
}

describe("106_description_source", () => {
  it("backfills user for cash/manual and bank for source rows", () => {
    const db = migrations(before106);
    const ws = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
    const run = Number(
      db
        .prepare(
          "INSERT INTO sync_runs (workspace_id,provider,status,scrape_from_date,started_at) VALUES (?,'hapoalim','completed','2026-01-01','2026-11-01')",
        )
        .run(ws).lastInsertRowid,
    );
    const insert = db.prepare(
      `INSERT INTO transactions (workspace_id,account_number,date,processed_date,original_amount,original_currency,charged_amount,description,type,status,provider,sync_run_id,dedup_hash,kind)
       VALUES (?,?,?,?,?,'ILS',?,?,'normal','completed',?,?,?,'expense')`,
    );
    insert.run(ws, "cash", "2026-11-01", "2026-11-01", -1, -1, "cash", "cash", run, "d1");
    insert.run(ws, "123", "2026-11-01", "2026-11-01", -1, -1, "manual", "manual", run, "d2");
    insert.run(ws, "123", "2026-11-01", "2026-11-01", -1, -1, "bank", "hapoalim", run, "d3");
    insert.run(ws, "123", "2026-11-01", "2026-11-01", -1, -1, "file", "file", run, "d4");

    db.exec(readFileSync("src/server/db/migrations/106_description_source.sql", "utf8"));

    expect(
      db
        .prepare("SELECT provider, description_source AS source FROM transactions ORDER BY id")
        .all(),
    ).toEqual([
      { provider: "cash", source: "user" },
      { provider: "manual", source: "user" },
      { provider: "hapoalim", source: "bank" },
      { provider: "file", source: "bank" },
    ]);
  });
});

function fixture() {
  const db = migrations(files);
  db.pragma("foreign_keys = OFF");
  holder.db = db;
  const ws = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  const run = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id,provider,status,scrape_from_date,started_at) VALUES (?,'file','completed','1970-01-01','1970-01-01')",
      )
      .run(ws).lastInsertRowid,
  );
  return { db, ws, run };
}

const synced = (date: string, amount: number) => ({
  accountNumber: "1234",
  date,
  processedDate: date,
  originalAmount: amount,
  originalCurrency: "ILS",
  chargedAmount: amount,
  description: "bank text",
  type: "normal",
  status: "completed",
});

describe("adoption keeps a user description", () => {
  it("does not overwrite a user description or merchant key; a source row still updates", () => {
    const { db, ws, run } = fixture();
    createAccountResult(ws, { provider: "file", number: "1234", label: "File" });
    const date = "2026-11-02";
    const insert = db.prepare(
      `INSERT INTO transactions (workspace_id,account_number,date,processed_date,original_amount,original_currency,charged_amount,description,type,status,provider,sync_run_id,dedup_hash,kind,merchant_key,description_source,memo,memo_source)
       VALUES (?,'1234',?,?,?,'ILS',?,'Coffee','normal','completed','file',?,?,'expense',?,?,?,'user')`,
    );
    insert.run(ws, date, date, -80, -80, run, "f1", "mine", "user", "keep note");
    insert.run(ws, "2026-11-03", "2026-11-03", -90, -90, run, "f2", "SUPER", "bank", null);

    expect(
      insertTransactions(
        ws,
        [synced(date, -80) as never, synced("2026-11-03", -90) as never],
        "max",
        1,
        run,
      ),
    ).toEqual({ added: 0, updated: 2 });

    const kept = db
      .prepare(
        "SELECT description, description_source AS source, merchant_key AS key, memo, memo_source AS memoSource FROM transactions WHERE adopted_at IS NOT NULL ORDER BY id LIMIT 1",
      )
      .get();
    expect(kept).toEqual({
      description: "Coffee",
      source: "user",
      key: "mine",
      memo: "keep note",
      memoSource: "user",
    });

    const replaced = db
      .prepare(
        "SELECT description, description_source AS source, merchant_key AS key FROM transactions WHERE adopted_at IS NOT NULL ORDER BY id DESC LIMIT 1",
      )
      .get();
    expect(replaced).toEqual({
      description: "bank text",
      source: "sync",
      key: "bank text",
    });
  });
});
