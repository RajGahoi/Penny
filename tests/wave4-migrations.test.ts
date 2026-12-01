import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import {
  listDeletedTransactions,
  purgeDeletedTransactions,
  queryTransactions,
  restoreTransaction,
  softDeleteTransaction,
} from "@/server/db/queries/transactions";

// These tests exercise the 099-102 migrations on the same schema the app ships, not a mock.
function columns(table: string): string[] {
  return (holder.db.pragma(`table_info(${table})`) as { name: string }[]).map((c) => c.name);
}

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db
    .prepare(
      "INSERT OR IGNORE INTO categories (workspace_id, name, color, kind) VALUES (1, 'Test Food', '#fff', 'expense')",
    )
    .run();
  holder.db
    .prepare(
      "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'manual', datetime('now'), 'completed', '2026-01-01')",
    )
    .run();
});
afterEach(() => holder.db.close());

describe("migrations 099-102", () => {
  it("adds budget metadata, payees and goal shares without replacing existing tables", () => {
    expect(columns("budgets")).toEqual(expect.arrayContaining(["group_label", "account_scope"]));
    expect(columns("budget_lines")).toEqual(expect.arrayContaining(["goal_amount", "goal_due"]));
    expect(columns("transactions")).toEqual(
      expect.arrayContaining(["payee_id", "deleted_at", "external_source", "external_id"]),
    );
    expect(
      holder.db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'goal_account_links'",
        )
        .get(),
    ).toEqual({ name: "goal_account_links" });
  });

  it("refuses to promise more than 100% of one account", () => {
    const accountId = Number(
      holder.db
        .prepare(
          "INSERT INTO accounts (workspace_id, provider, kind, number, label, currency) VALUES (1, 'leumi', 'bank', '1', 'Main', 'ILS')",
        )
        .run().lastInsertRowid,
    );
    const goal = (name: string) =>
      Number(
        holder.db
          .prepare(
            "INSERT INTO goals (workspace_id, name, target_amount, target_date, saved_amount) VALUES (1, ?, 1000, '2027-01-01', 0)",
          )
          .run(name).lastInsertRowid,
      );
    const a = goal("Car");
    const b = goal("Trip");
    holder.db
      .prepare("INSERT INTO goal_account_links (goal_id, account_id, share_pct) VALUES (?, ?, 60)")
      .run(a, accountId);
    expect(() =>
      holder.db
        .prepare(
          "INSERT INTO goal_account_links (goal_id, account_id, share_pct) VALUES (?, ?, 50)",
        )
        .run(b, accountId),
    ).toThrow(/100/);
  });
});

describe("trash", () => {
  function addExpense(): number {
    return Number(
      holder.db
        .prepare(
          `INSERT INTO transactions
             (workspace_id, account_number, date, processed_date, original_amount, original_currency,
              charged_amount, charged_currency, description, type, status, provider, sync_run_id,
              dedup_hash, kind)
           VALUES (1, 'A1', '2026-05-02', '2026-05-02', -100, 'ILS', -100, 'ILS', 'Shop',
             'normal', 'completed', 'manual', 1, 'trash-1', 'expense')`,
        )
        .run().lastInsertRowid,
    );
  }

  const spend = () =>
    (
      holder.db
        .prepare("SELECT COALESCE(SUM(spend), 0) AS total FROM v_spend_rows WHERE workspace_id = 1")
        .get() as { total: number }
    ).total;

  it("hides a soft-deleted row from spend views, lists it in trash and restores it", () => {
    const id = addExpense();
    expect(spend()).toBe(100);
    expect(softDeleteTransaction(1, id)).toBe(true);
    expect(spend()).toBe(0);
    expect(
      queryTransactions(1, { from: "2026-05-01", to: "2026-05-31", limit: 10, offset: 0 }).total,
    ).toBe(0);
    expect(listDeletedTransactions(1)).toMatchObject([{ id, description: "Shop" }]);
    expect(restoreTransaction(1, id)).toBe(true);
    expect(spend()).toBe(100);
    expect(listDeletedTransactions(1)).toEqual([]);
  });

  it("purges trashed rows only after the grace period", () => {
    const id = addExpense();
    softDeleteTransaction(1, id);
    expect(purgeDeletedTransactions(1, 30)).toBe(0);
    holder.db
      .prepare("UPDATE transactions SET deleted_at = datetime('now', '-40 days') WHERE id = ?")
      .run(id);
    expect(purgeDeletedTransactions(1, 30)).toBe(1);
    expect(holder.db.prepare("SELECT COUNT(*) AS count FROM transactions").get()).toEqual({
      count: 0,
    });
  });
});
