import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

let db: ReturnType<typeof import("@/server/db/index").getDb>;
let home: typeof import("@/server/db/queries/home");
let israelNoon: typeof import("@/lib/dates").israelNoon;
let toLocalISODate: typeof import("@/lib/dates").toLocalISODate;
let workspaceId: number;
let syncRunId: number;

function addExpense(date: string, amount: number, description: string, sequence = 0) {
  db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        dedup_hash, dedup_sequence, kind)
     VALUES (?, 'A1', ?, ?, ?, 'ILS', ?, 'ILS', ?, 'normal', 'completed', 'manual', ?, ?, ?, 'expense')`,
  ).run(
    workspaceId,
    date,
    date,
    -amount,
    -amount,
    description,
    syncRunId,
    `queries-test-${description}-${sequence}`,
    sequence,
  );
}

function addCredential(provider: string, label: string): number {
  return Number(
    db
      .prepare(
        "INSERT INTO bank_credentials (workspace_id, provider, label, credentials_encrypted, iv, auth_tag) VALUES (?, ?, ?, x'00', x'00', x'00')",
      )
      .run(workspaceId, provider, label).lastInsertRowid,
  );
}

function addRun(
  credentialId: number,
  provider: string,
  status: "running" | "completed" | "failed",
  startedAt: string,
  completedAt: string | null,
  error: string | null = null,
) {
  return Number(
    db
      .prepare(
        `INSERT INTO sync_runs
           (workspace_id, provider, credential_id, started_at, completed_at, status, error_message, scrape_from_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, '2026-01-01')`,
      )
      .run(workspaceId, provider, credentialId, startedAt, completedAt, status, error)
      .lastInsertRowid,
  );
}

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-home-queries-"));
  db = (await import("@/server/db/index")).getDb();
  home = await import("@/server/db/queries/home");
  ({ israelNoon, toLocalISODate } = await import("@/lib/dates"));

  db.prepare("DELETE FROM transaction_allocations").run();
  db.prepare("DELETE FROM transactions").run();
  db.prepare("DELETE FROM sync_runs").run();
  db.prepare("DELETE FROM bank_credentials").run();
  db.prepare("DELETE FROM account_balances").run();
  workspaceId = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  syncRunId = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'manual', datetime('now'), 'completed', '2026-01-01')",
      )
      .run(workspaceId).lastInsertRowid,
  );

  const now = israelNoon();
  const months = [2, 1, 0].map((back) => {
    const start = new Date(now.getFullYear(), now.getMonth() - back, 15);
    return toLocalISODate(start);
  });
  addExpense(months[0], 111.11, "Two months ago", 1);
  addExpense(months[1], 222.22, "Last month", 2);
  addExpense(months[2], 50.33, "This month", 3);
});

describe("home historical trend", () => {
  it("returns one point per month from a single grouped read", () => {
    const spy = vi.spyOn(db, "prepare");
    const points = home.getHistoricalTrend(workspaceId, 3);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();

    expect(points).toHaveLength(3);
    expect(points.map((point) => point.total)).toEqual([111.11, 222.22, 50.33]);
    expect(points.filter((point) => point.isCurrent)).toHaveLength(1);
  });
});

describe("home bank health", () => {
  it("reads latest runs and drift in a fixed number of queries regardless of credential count", () => {
    const isracard = addCredential("isracard", "Card");
    const leumi = addCredential("leumi", "Bank");
    addCredential("max", "Max");

    addRun(isracard, "isracard", "failed", "2026-05-01 08:00:00", "2026-05-01 08:01:00", "old");
    addRun(isracard, "isracard", "completed", "2026-05-02 08:00:00", "2099-01-01 08:01:00");
    addRun(leumi, "leumi", "failed", "2026-05-02 08:00:00", "2026-05-02 08:01:00", "Bank changed");
    // max has no run: still reported as never synced.

    db.prepare(
      `INSERT INTO account_balances (workspace_id, provider, account_number, balance, drift)
       VALUES (?, 'isracard', '1234', 1000, 12.5)`,
    ).run(workspaceId);
    db.prepare(
      `INSERT INTO account_balances (workspace_id, provider, account_number, balance, drift)
       VALUES (?, 'leumi', '5678', 2000, 3.25)`,
    ).run(workspaceId);

    const spy = vi.spyOn(db, "prepare");
    const health = home.getBankHealth(workspaceId);
    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();

    expect(health).toHaveLength(3);
    expect(health.find((row) => row.provider === "isracard")).toMatchObject({
      status: "ok",
      drift: 12.5,
      lastSyncAt: "2099-01-01 08:01:00",
    });
    expect(health.find((row) => row.provider === "leumi")).toMatchObject({
      status: "error",
      errorMessage: "Bank changed",
    });
    expect(health.find((row) => row.provider === "max")).toMatchObject({
      status: "never",
      lastSyncAt: null,
    });
  });

  it("ships the Home indexes added by migration 096", () => {
    const transactionIndexes = (
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'transactions'",
        )
        .all() as { name: string }[]
    ).map((row) => row.name);
    const allocationIndexes = (
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'transaction_allocations'",
        )
        .all() as { name: string }[]
    ).map((row) => row.name);

    expect(transactionIndexes).toContain("idx_transactions_home_rows");
    expect(allocationIndexes).toContain("idx_allocations_transaction_amount");
  });
});
