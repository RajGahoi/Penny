import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import {
  ensureBudgetPeriodsAhead,
  getPeriodBudget,
  getStoredBudgetPeriod,
  setBudgetForPeriod,
  setBudgetLineGoal,
} from "@/server/db/queries/budget-periods";
import { budgetSchedulePeriod, type BudgetSchedule } from "@/lib/finance-period";

const weekly: BudgetSchedule = { kind: "weekly", anchorDay: 1, weekStart: 0 };
let categoryId: number;

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db
    .prepare(
      "INSERT OR IGNORE INTO categories (workspace_id, name, color, kind) VALUES (1, 'Schedule Food', '#fff', 'expense')",
    )
    .run();
  categoryId = (
    holder.db.prepare("SELECT id FROM categories WHERE workspace_id = 1 LIMIT 1").get() as {
      id: number;
    }
  ).id;
  holder.db
    .prepare(
      "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'manual', datetime('now'), 'completed', '2026-01-01')",
    )
    .run();
});
afterEach(() => holder.db.close());

function addIncome(amount: number, date: string) {
  holder.db
    .prepare(
      `INSERT INTO transactions
         (workspace_id, account_number, date, processed_date, original_amount, original_currency,
          charged_amount, charged_currency, description, type, status, provider, sync_run_id,
          dedup_hash, kind)
       VALUES (1, 'A1', ?, ?, ?, 'ILS', ?, 'ILS', 'Salary', 'normal', 'completed', 'manual', 1,
         'income-1', 'income')`,
    )
    .run(date, date, amount, amount);
}

describe("budget periods follow the plan schedule", () => {
  it("creates weekly keys and computes Ready to Assign from income minus base", () => {
    const range = budgetSchedulePeriod(weekly, "2026-05-13");
    addIncome(1000, "2026-05-13");
    expect(setBudgetForPeriod(1, range, 1, categoryId, 100, weekly)).toBe(true);

    const { lines, view } = getPeriodBudget(1, range, 1, weekly);
    expect(range.key).toBe("W:2026-W19");
    expect(view.income).toBe(1000);
    expect(view.readyToAssign).toBe(900);
    expect(view.planned).toBe(100);
    expect(lines[0]).toMatchObject({ categoryId, base: 100, budget: 100 });
    expect(getStoredBudgetPeriod(1, range.key)).toEqual(range);
  });

  it("stores a sinking-fund goal on the period line", () => {
    const range = budgetSchedulePeriod(weekly, "2026-05-13");
    setBudgetForPeriod(1, range, 1, categoryId, 100, weekly);
    expect(setBudgetLineGoal(1, range.key, categoryId, 900, "2027-01-01")).toBe(true);
    expect(getPeriodBudget(1, range, 1, weekly).lines[0]).toMatchObject({
      goalAmount: 900,
      goalDue: "2027-01-01",
    });
  });

  it("creates the period ahead without needing a calendar month", () => {
    ensureBudgetPeriodsAhead(1, weekly, "2026-05-13", 2, 1);
    const keys = (
      holder.db
        .prepare(
          "SELECT period AS key FROM budget_periods WHERE workspace_id = 1 ORDER BY from_date",
        )
        .all() as { key: string }[]
    ).map((row) => row.key);
    expect(keys).toEqual(["W:2026-W19", "W:2026-W20", "W:2026-W21"]);
  });

  it("keeps semi-monthly periods separate and carries a positive rollover", () => {
    const schedule: BudgetSchedule = { kind: "semimonthly", anchorDay: 1, weekStart: 0 };
    const first = budgetSchedulePeriod(schedule, "2026-05-10");
    const second = budgetSchedulePeriod(schedule, "2026-05-20");
    addIncome(500, "2026-05-10");
    holder.db
      .prepare(
        "INSERT INTO budgets (workspace_id, category_id, monthly_amount, rollover_rule) VALUES (1, ?, 100, 'positive')",
      )
      .run(categoryId);
    setBudgetForPeriod(1, first, 1, categoryId, 100, schedule);
    const next = getPeriodBudget(1, second, 1, schedule);

    expect(first.key).toBe("S:2026-05-A");
    expect(second.key).toBe("S:2026-05-B");
    expect(next.lines[0].carryIn).toBe(100);
    expect(next.view.planned).toBe(200);
  });
});
