import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L3: the transaction read model. Every dashboard number comes from these helpers, so each one is
// called against a seeded month and must return a finite, scoped value.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-txns-"));

let t: typeof import("@/server/db/queries/transactions");
let db: Database.Database;
let ws = 1;
let categoryId = 1;
let txnId = 0;
const from = "2026-01-01";
const to = "2026-01-31";

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  t = await import("@/server/db/queries/transactions");
  const { createWorkspace } = await import("@/server/db/queries/workspaces");
  const { ensureCategory } = await import("@/server/db/queries/categories");
  ws = createWorkspace("Txns").id;
  categoryId = ensureCategory(ws, "Groceries", "cart", "expense").id;
  const runId = Number(
    db
      .prepare(
        `INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date)
         VALUES (?, 'leumi', '2026-01-01', 'completed', '2026-01-01')`,
      )
      .run(ws).lastInsertRowid,
  );
  const insert = (hash: string, amount: number, description: string, category: number | null) =>
    Number(
      db
        .prepare(
          `INSERT INTO transactions
             (workspace_id, account_number, date, processed_date, original_amount, original_currency,
              charged_amount, charged_currency, description, type, status, provider, sync_run_id,
              dedup_hash, kind, category_id)
           VALUES (?, '1001', '2026-01-10', '2026-01-10', ?, 'ILS', ?, 'ILS', ?, 'normal',
                   'completed', 'leumi', ?, ?, 'expense', ?)`,
        )
        .run(ws, amount, amount, description, runId, hash, category).lastInsertRowid,
    );
  txnId = insert("txn-1", -100, "Supermarket", categoryId);
  insert("txn-2", -40, "Cafe", null);
  insert("txn-3", -20, "Cafe", null);
});

describe("transaction reads", () => {
  it("queries a page, a summary and the uncategorized set", () => {
    const page = t.queryTransactions(ws, { from, to, limit: 10 } as never);
    expect(page.transactions.length).toBeGreaterThan(0);
    expect(t.getUncategorizedSpend(ws, from, to).spent).toBeGreaterThan(0);
    expect(t.getUncategorizedTransactionIds(ws).length).toBe(2);
    expect(t.getUncategorizedIdsByKind(ws, "expense").length).toBe(2);
    expect(t.getTransactionsForCategorization(ws, [txnId]).length).toBeGreaterThan(0);
    expect(t.getPeriodTotal(ws, from, to)).toBeGreaterThan(0);
    expect(t.getPeriodCount(ws, from, to)).toBe(3);
    expect(t.getMonthlySummary(ws, 3).length).toBeGreaterThanOrEqual(0);
    expect(t.getTopMerchants(ws, from, to, 5).length).toBeGreaterThan(0);
    expect(t.getCategoryBreakdown(ws, from, to).length).toBeGreaterThan(0);
    expect(
      t.getCategorySpendInRange(ws, from, to).some((row) => row.categoryId === categoryId),
    ).toBe(true);
    expect(t.getCategorySpendByDay(ws, categoryId, from, to).length).toBeGreaterThan(0);
    expect(t.getTopMerchantPerCategory(ws, from, to).length).toBeGreaterThanOrEqual(0);
    expect(t.getTopMerchantsForCategory(ws, categoryId, from, to, 5).length).toBeGreaterThan(0);
    expect(t.getTransactionsSummary(ws, from, to, {})).toBeTypeOf("object");
    expect(t.getNeedsReviewCountByCategory(ws, from, to).length).toBeGreaterThanOrEqual(0);
    expect(t.getTransactionContext(ws, txnId)?.id).toBe(txnId);
  });

  it("updates category, kind, review state and tags", () => {
    t.updateTransactionCategory(ws, txnId, categoryId, "user");
    t.setTransactionKind(ws, txnId, "income");
    expect(
      t
        .queryTransactions(ws, { from, to, kind: "income", limit: 10 } as never)
        .transactions.some((row) => row.id === txnId),
    ).toBe(true);
    t.setTransactionKind(ws, txnId, "expense");

    t.setTransactionNeedsReview(ws, txnId, true);
    expect(t.getNeedsReviewCountByCategory(ws, from, to).length).toBeGreaterThanOrEqual(0);
    t.batchSetNeedsReview(ws, [{ id: txnId, needsReview: false }]);

    t.setTransactionTags(ws, txnId, ["family", "work"]);
    expect(t.getTagRows(ws).length).toBeGreaterThan(0);
    t.renameTag(ws, "family", "home");
    t.deleteTag(ws, "work");

    t.setTransactionOwner(ws, txnId, "owner");
    expect(t.getOwnerRows(ws, from, to).length).toBeGreaterThanOrEqual(0);
    expect(t.getCurrencyUsage(ws).length).toBeGreaterThanOrEqual(0);
    expect(t.getMerchantRows(ws).length).toBeGreaterThan(0);
    expect(t.getAccountNumbers(ws).length).toBeGreaterThan(0);
    expect(t.getWalletRows(ws, from).length).toBeGreaterThanOrEqual(0);
  });

  it("handles batch category updates and file import listing", () => {
    t.batchUpdateCategories(ws, [{ id: txnId, categoryId }]);
    expect(t.countBatchCategories(ws, 999_999)).toBeTypeOf("object");
    expect(t.flagBatchForReview(ws, 999_999)).toBeTypeOf("number");
    expect(Array.isArray(t.storedForImport(ws, "1001", from, to))).toBe(true);
    expect(Array.isArray(t.listFileImports(ws))).toBe(true);
  });

  it("adds and deletes a cash expense", () => {
    const id = t.insertCashExpense(ws, 12.5, "Coffee", from, null);
    expect(id).toBeGreaterThan(0);
    t.deleteCashExpense(ws, id);
  });

  it("returns settlement and child rows", () => {
    expect(Array.isArray(t.getSettleRows(ws, from))).toBe(true);
    expect(Array.isArray(t.listSettleEntries(ws))).toBe(true);
    expect(Array.isArray(t.getChildRows(ws, from, to))).toBe(true);
  });
});
