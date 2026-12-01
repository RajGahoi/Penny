import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import {
  addPayeeAlias,
  assignPayee,
  backfillPayees,
  createPayee,
  listPayees,
  mergePayees,
  payeeReport,
  previewPayeeMerge,
} from "@/server/db/queries/payees";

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

function addExpense(merchantKey: string, amount: number, hash: string): number {
  return Number(
    holder.db
      .prepare(
        `INSERT INTO transactions
           (workspace_id, account_number, date, processed_date, original_amount, original_currency,
            charged_amount, charged_currency, description, type, status, provider, sync_run_id,
            dedup_hash, kind, merchant_key)
         VALUES (1, 'A1', '2026-05-02', '2026-05-02', ?, 'ILS', ?, 'ILS', 'Shop', 'normal',
           'completed', 'manual', 1, ?, 'expense', ?)`,
      )
      .run(-amount, -amount, hash, merchantKey).lastInsertRowid,
  );
}

describe("payees", () => {
  it("creates one payee per name and updates defaults on repeat", () => {
    const a = createPayee(1, "Supermarket", { defaultKind: "expense" });
    const b = createPayee(1, "Supermarket", { defaultCategoryId: 1 });
    expect(b.id).toBe(a.id);
    expect(b.defaultCategoryId).toBe(1);
    expect(listPayees(1)).toHaveLength(1);
  });

  it("adds aliases without rewriting history", () => {
    const payee = createPayee(1, "Supermarket");
    expect(addPayeeAlias(1, payee.id, "שופרסל")).toBe(true);
    expect(addPayeeAlias(1, payee.id, "שופרסל")).toBe(false);
    expect(
      holder.db
        .prepare("SELECT raw_pattern AS raw FROM payee_aliases WHERE payee_id = ?")
        .all(payee.id),
    ).toEqual([{ raw: "שופרסל" }]);
  });

  it("previews and merges a payee into another", () => {
    const source = createPayee(1, "AMZN MKTP");
    const target = createPayee(1, "Amazon");
    addPayeeAlias(1, source.id, "AMZN");
    const txn = addExpense("amzn", 100, "p1");
    assignPayee(1, txn, source.id);

    expect(previewPayeeMerge(1, source.id, target.id)).toMatchObject({
      aliases: ["AMZN"],
      transactions: 1,
    });
    expect(mergePayees(1, source.id, target.id)).toEqual({ aliases: 1, transactions: 1 });
    expect(listPayees(1).map((payee) => payee.name)).toEqual(["Amazon"]);
    expect(
      holder.db.prepare("SELECT payee_id AS payeeId FROM transactions WHERE id = ?").get(txn),
    ).toEqual({ payeeId: target.id });
    expect(
      holder.db
        .prepare("SELECT COUNT(*) AS count FROM payee_aliases WHERE payee_id = ?")
        .get(target.id),
    ).toEqual({ count: 1 });
  });

  it("backfills missing payees from merchant keys and reports spend", () => {
    addExpense("supermarket", 100, "b1");
    addExpense("supermarket", 50, "b2");
    addExpense("cafe", 20, "b3");
    expect(backfillPayees(1)).toEqual({ created: 2, assigned: 3 });
    expect(backfillPayees(1)).toEqual({ created: 0, assigned: 0 });

    const report = payeeReport(1, "2026-05-01", "2026-05-31");
    expect(report.find((row) => row.name === "supermarket")).toMatchObject({
      transactions: 2,
      spend: 150,
    });
  });
});
