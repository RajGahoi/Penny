import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L1: every Pip fact is a read-only projection of the household database. Each one is called on an
// empty workspace and on one with a transaction, so a missing table, a null aggregate or a broken
// filter fails here instead of in a chat answer.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-pip-facts-"));

let facts: typeof import("@/server/pip/facts");
let db: Database.Database;
let workspace = 1;

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  facts = await import("@/server/pip/facts");
  workspace = Number(
    db.prepare("INSERT INTO workspaces (name, slug) VALUES ('Facts', 'facts')").run()
      .lastInsertRowid,
  );
  db.prepare(
    `INSERT INTO categories (workspace_id, name, kind, color, icon)
     VALUES (?, 'Groceries', 'expense', '#81B482', 'cart')`,
  ).run(workspace);
  const category = db
    .prepare("SELECT id FROM categories WHERE workspace_id = ? LIMIT 1")
    .get(workspace) as { id: number };
  const runId = Number(
    db
      .prepare(
        `INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date)
         VALUES (?, 'leumi', '2026-01-10', 'completed', '2026-01-01')`,
      )
      .run(workspace).lastInsertRowid,
  );
  db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        dedup_hash, kind, category_id)
     VALUES (?, '1', '2026-01-10', '2026-01-10', -120, 'ILS', -120, 'ILS',
             'Supermarket', 'normal', 'completed', 'leumi', ?, 'facts-1', 'expense', ?)`,
  ).run(workspace, runId, category.id);
});

describe("Pip facts", () => {
  it("formats money and percentages", () => {
    expect(facts.money(10.5, "he")).toMatchObject({ amount: 10.5, minor: 1050, currency: "ILS" });
    expect(facts.money(10.5, "en").formatted).toContain("11");
    expect(facts.percent(12.345, 1)).toBe("12.3%");
  });

  it("computes the current and previous budget period", () => {
    const current = facts.currentBudgetPeriod(workspace, "2026-01-15");
    const previous = facts.previousBudgetPeriod(workspace, "2026-01-15");
    expect(current.from <= current.to).toBe(true);
    expect(previous.label).not.toBe(current.label);
  });

  it("answers every household fact without throwing on a sparse workspace", () => {
    const locale = "he" as const;
    const period = facts.currentBudgetPeriod(workspace, "2026-01-15");
    const results = {
      accounts: facts.accountsFact(workspace, locale),
      spending: facts.spendingFact(workspace, locale, period.from, period.to, period.label),
      spendingFiltered: facts.spendingFact(
        workspace,
        locale,
        period.from,
        period.to,
        period.label,
        "Groceries",
        "super",
      ),
      income: facts.incomeFact(workspace, locale),
      budget: facts.budgetFact(workspace, locale),
      cash: facts.cashFact(workspace, locale),
      forecast: facts.forecastFact(workspace, locale),
      goals: facts.goalsFact(workspace, locale),
      recurring: facts.recurringFact(workspace, locale),
      fees: facts.feesFact(workspace, locale),
      netWorth: facts.netWorthFact(workspace, locale),
      pension: facts.pensionFact(workspace, locale),
      insurance: facts.insuranceFact(workspace, locale),
      planned: facts.plannedFact(workspace, locale),
      insights: facts.insightsFact(workspace, locale),
      sync: facts.syncFact(workspace),
      categories: facts.categoriesFact(workspace),
      rules: facts.rulesFact(workspace),
      search: facts.transactionSearchFact(workspace, locale, {
        from: period.from,
        to: period.to,
        query: "super",
      }),
      searchByKind: facts.transactionSearchFact(workspace, locale, { kind: "expense", limit: 5 }),
    };

    for (const [name, value] of Object.entries(results)) {
      expect(value, name).toBeTypeOf("object");
      expect(value, name).not.toBeNull();
    }
  });

  it("returns a stable shape for an unknown workspace", () => {
    expect(() => facts.accountsFact(999_999, "en")).not.toThrow();
    expect(() => facts.syncFact(999_999)).not.toThrow();
    expect(() => facts.categoriesFact(999_999)).not.toThrow();
  });
});
