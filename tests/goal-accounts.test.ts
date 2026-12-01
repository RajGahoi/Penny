import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import {
  goalPace,
  goalProgress,
  listGoalAccountShares,
  setGoalAccountShares,
} from "@/server/db/queries/goal-accounts";

let accountA: number;
let accountB: number;
let goalA: number;
let goalB: number;

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db
    .prepare(
      "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'manual', datetime('now'), 'completed', '2026-01-01')",
    )
    .run();
  const addAccount = (number: string, label: string) =>
    Number(
      holder.db
        .prepare(
          "INSERT INTO accounts (workspace_id, provider, kind, number, label, currency) VALUES (1, 'leumi', 'bank', ?, ?, 'ILS')",
        )
        .run(number, label).lastInsertRowid,
    );
  accountA = addAccount("A1", "Checking");
  accountB = addAccount("B1", "Savings");
  const addGoal = (name: string) =>
    Number(
      holder.db
        .prepare(
          "INSERT INTO goals (workspace_id, name, target_amount, target_date, saved_amount) VALUES (1, ?, 10000, '2027-01-01', 0)",
        )
        .run(name).lastInsertRowid,
    );
  goalA = addGoal("Car");
  goalB = addGoal("Trip");
});
afterEach(() => holder.db.close());

describe("goal account shares", () => {
  it("splits progress across accounts and keeps the latest as-of", () => {
    holder.db
      .prepare(
        "INSERT INTO account_balances (workspace_id, account_id, provider, account_number, balance, as_of) VALUES (1, ?, 'leumi', 'A1', 4000, '2026-06-01')",
      )
      .run(accountA);
    holder.db
      .prepare(
        "INSERT INTO account_balances (workspace_id, account_id, provider, account_number, balance, as_of) VALUES (1, ?, 'leumi', 'B1', 2000, '2026-06-02')",
      )
      .run(accountB);

    expect(
      setGoalAccountShares(1, goalA, [
        { accountId: accountA, sharePct: 50 },
        { accountId: accountB, sharePct: 25 },
      ]),
    ).toBe(true);
    expect(listGoalAccountShares(1, goalA)).toMatchObject([
      { accountId: accountA, sharePct: 50, balance: 4000, source: "balance" },
      { accountId: accountB, sharePct: 25, balance: 2000, source: "balance" },
    ]);
    expect(goalProgress(1, { id: goalA, targetAmount: 10000 })).toMatchObject({
      savedByShares: 2500,
      progressPct: 25,
      asOf: "2026-06-02",
    });
  });

  it("refuses to promise more than 100% of one account across goals", () => {
    expect(setGoalAccountShares(1, goalA, [{ accountId: accountA, sharePct: 60 }])).toBe(true);
    expect(setGoalAccountShares(1, goalB, [{ accountId: accountA, sharePct: 50 }])).toBe(false);
    expect(setGoalAccountShares(1, goalB, [{ accountId: accountA, sharePct: 40 }])).toBe(true);
  });

  it("returns no pace before six complete months and the median after", () => {
    for (let month = 1; month <= 6; month++) {
      const date = `2026-${String(month).padStart(2, "0")}-15`;
      const txn = Number(
        holder.db
          .prepare(
            `INSERT INTO transactions
               (workspace_id, account_number, date, processed_date, original_amount, original_currency,
                charged_amount, charged_currency, description, type, status, provider, sync_run_id,
                dedup_hash, kind)
             VALUES (1, 'A1', ?, ?, -100, 'ILS', -100, 'ILS', 'Save', 'normal', 'completed', 'manual',
               1, ?, 'transfer')`,
          )
          .run(date, date, `pace-${month}`).lastInsertRowid,
      );
      holder.db
        .prepare(
          "INSERT INTO goal_links (transaction_id, goal_id, contribution) VALUES (?, ?, 100)",
        )
        .run(txn, goalA);
    }
    expect(goalPace(1, goalA, "2026-07-15")).toBe(100);
    expect(goalPace(1, goalA, "2026-05-15")).toBeNull();
  });
});
