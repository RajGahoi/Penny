import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import { trackerSpend } from "@/server/db/queries/tracker-spend";

function addExpense(description: string, amount: number, hash: string, account = "A1"): number {
  return Number(
    holder.db
      .prepare(
        `INSERT INTO transactions
           (workspace_id, account_number, date, processed_date, original_amount, original_currency,
            charged_amount, charged_currency, description, type, status, provider, sync_run_id,
            dedup_hash, kind)
         VALUES (1, ?, '2026-05-10', '2026-05-10', ?, 'ILS', ?, 'ILS', ?, 'normal', 'completed',
           'manual', 1, ?, 'expense')`,
      )
      .run(account, -amount, -amount, description, hash).lastInsertRowid,
  );
}

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db
    .prepare(
      "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'manual', datetime('now'), 'completed', '2026-01-01')",
    )
    .run();
});
afterEach(() => holder.db.close());

describe("tracker dimension spend", () => {
  it("sums by tag, account and payee", () => {
    const a = addExpense("Shop", 100, "tag-1", "A1");
    const b = addExpense("Cafe", 25, "tag-2", "A2");
    holder.db
      .prepare(
        "INSERT INTO transaction_tags (workspace_id, transaction_id, tag) VALUES (1, ?, 'food')",
      )
      .run(a);
    holder.db
      .prepare(
        "INSERT INTO transaction_tags (workspace_id, transaction_id, tag) VALUES (1, ?, 'food')",
      )
      .run(b);
    const payee = Number(
      holder.db.prepare("INSERT INTO payees (workspace_id, name) VALUES (1, 'Cafe')").run()
        .lastInsertRowid,
    );
    holder.db.prepare("UPDATE transactions SET payee_id = ? WHERE id = ?").run(payee, b);

    expect(trackerSpend(1, "2026-05-01", "2026-05-31", "tag", "food")).toBe(125);
    expect(trackerSpend(1, "2026-05-01", "2026-05-31", "account", "A2")).toBe(25);
    expect(trackerSpend(1, "2026-05-01", "2026-05-31", "payee", "cafe")).toBe(25);
    expect(trackerSpend(1, "2026-05-01", "2026-05-31", "category", "food")).toBe(0);
  });
});
