import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { getAllBudgets } from "@/server/db/queries/budgets";
import { getCategorySpendInRange, getPeriodTotal } from "@/server/db/queries/transactions";
import { checkIntegrity } from "@/server/finance/integrity";

const FROM = "2026-01-01";
const TO = "2026-01-31";
let ws1: number;
let ws2: number;
let category1: number;
let category2: number;

beforeAll(() => {
  const db = getDb();
  ws1 = (db.prepare("SELECT id FROM workspaces ORDER BY id LIMIT 1").get() as { id: number }).id;
  category1 = (
    db
      .prepare("SELECT id FROM categories WHERE workspace_id=? AND kind='expense' ORDER BY id")
      .get(ws1) as { id: number }
  ).id;
  category2 = (
    db
      .prepare(
        "SELECT id FROM categories WHERE workspace_id=? AND kind='expense' AND id<>? ORDER BY id",
      )
      .get(ws1, category1) as { id: number }
  ).id;

  ws2 = Number(
    db
      .prepare("INSERT INTO workspaces (name, slug) VALUES ('Second', 'reconciliation-second')")
      .run().lastInsertRowid,
  );
  const cat = Number(
    db
      .prepare(
        "INSERT INTO categories (workspace_id, name, color, kind) VALUES (?, 'Home', '#fff', 'expense')",
      )
      .run(ws2).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO budgets (workspace_id, category_id, monthly_amount, is_auto) VALUES (?, ?, 700, 0)",
  ).run(ws2, cat);
  db.prepare(
    "INSERT INTO budgets (workspace_id, category_id, monthly_amount, is_auto) VALUES (?, ?, 900, 0)",
  ).run(ws1, category1);

  const run = (workspaceId: number, provider: string) =>
    Number(
      db
        .prepare(
          "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, ?, datetime('now'), 'completed', '2026-01-01')",
        )
        .run(workspaceId, provider).lastInsertRowid,
    );
  const insert = db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        dedup_hash, dedup_sequence, kind, flow_type, category_id, category_source)
     VALUES (?, '1001', ?, ?, ?, 'ILS', ?, 'ILS', ?, 'normal', 'completed', 'leumi', ?, ?, 0,
       'expense', 'expense', ?, 'user')`,
  );
  const sync1 = run(ws1, "leumi");
  const sync2 = run(ws2, "leumi");
  insert.run(ws1, "2026-01-05", "2026-01-05", -100, -100, "Groceries", sync1, "recon-1", category1);
  insert.run(ws1, "2026-01-07", "2026-01-07", -40, -40, "Home", sync1, "recon-2", category2);
  insert.run(ws2, "2026-01-05", "2026-01-05", -500, -500, "Groceries", sync2, "recon-3", cat);
});

describe("data reconciliation", () => {
  it("the summary total, category split and database rows agree", () => {
    const period = getPeriodTotal(ws1, FROM, TO);
    const byCategory = getCategorySpendInRange(ws1, FROM, TO);
    const database = getDb()
      .prepare(
        "SELECT ROUND(SUM(-personal_amount), 2) AS total FROM transactions WHERE workspace_id=? AND date>=? AND date<=? AND status='completed' AND kind='expense' AND is_excluded=0",
      )
      .get(ws1, FROM, TO) as { total: number };

    expect(period).toBe(140);
    expect(byCategory.reduce((sum, row) => sum + row.amount, 0)).toBeCloseTo(period, 2);
    expect(database.total).toBe(period);
  });

  it("the budget rows the API returns are the budgets in the database", () => {
    const api = getAllBudgets(ws1);
    const database = getDb()
      .prepare(
        "SELECT category_id AS categoryId, monthly_amount AS monthlyAmount, is_auto AS isAuto FROM budgets WHERE workspace_id=? ORDER BY category_id",
      )
      .all(ws1) as { categoryId: number; monthlyAmount: number; isAuto: number }[];

    expect(api).toEqual(
      database.map((row) => ({
        categoryId: row.categoryId,
        monthlyAmount: row.monthlyAmount,
        isAuto: row.isAuto === 1,
      })),
    );
  });

  it("another workspace never leaks into the summary", () => {
    expect(getPeriodTotal(ws2, FROM, TO)).toBe(500);
    expect(getPeriodTotal(ws1, FROM, TO)).toBe(140);
    expect(getAllBudgets(ws1).every((budget) => budget.monthlyAmount !== 700)).toBe(true);
  });

  it("integrity is clean for the workspace and for the whole database", () => {
    const report = checkIntegrity(ws1);
    expect(report.ok).toBe(true);
    expect(report.foreignKeyViolations).toBe(0);
    expect(report.duplicateGroups).toBe(0);
    expect(report.splitSumMismatches).toBe(0);
    expect(report.categoryKindMismatches).toBe(0);
    expect(report.accountMismatches).toBe(0);
    expect(report.flowTotalsMatch).toBe(true);
    expect(report.viewDifference).toBe(0);

    expect(checkIntegrity(null).foreignKeyViolations).toBe(0);
  });
});
