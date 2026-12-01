import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

let db: ReturnType<typeof import("@/server/db/index").getDb>;
let home: typeof import("@/server/db/queries/home");
let workspaceId: number;
let syncRunId: number;
let foodId: number;
let groceriesId: number;
let restaurantsId: number;

function addExpense(categoryId: number, description: string, amount: number, sequence: number) {
  db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        dedup_hash, dedup_sequence, kind, category_id)
     VALUES (?, 'A1', '2026-03-10', '2026-03-10', ?, 'ILS', ?, 'ILS', ?, 'normal', 'completed',
       'manual', ?, ?, ?, 'expense', ?)`,
  ).run(
    workspaceId,
    -amount,
    -amount,
    description,
    syncRunId,
    `scroll-test-${sequence}`,
    sequence,
    categoryId,
  );
}

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-home-scroll-"));
  db = (await import("@/server/db/index")).getDb();
  home = await import("@/server/db/queries/home");

  db.prepare("DELETE FROM transaction_allocations").run();
  db.prepare("DELETE FROM transactions").run();
  db.prepare("DELETE FROM categories").run();
  workspaceId = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  syncRunId = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'manual', datetime('now'), 'completed', '2026-01-01')",
      )
      .run(workspaceId).lastInsertRowid,
  );

  foodId = Number(
    db
      .prepare(
        "INSERT INTO categories (workspace_id, name, color, icon, kind) VALUES (?, 'Food', '#111111', 'utensils', 'expense')",
      )
      .run(workspaceId).lastInsertRowid,
  );
  groceriesId = Number(
    db
      .prepare(
        "INSERT INTO categories (workspace_id, name, color, icon, kind, parent_id) VALUES (?, 'Groceries', '#222222', 'cart', 'expense', ?)",
      )
      .run(workspaceId, foodId).lastInsertRowid,
  );
  restaurantsId = Number(
    db
      .prepare(
        "INSERT INTO categories (workspace_id, name, color, icon, kind) VALUES (?, 'Restaurants', '#333333', 'fork', 'expense')",
      )
      .run(workspaceId).lastInsertRowid,
  );

  addExpense(groceriesId, "Groceries Store", 300, 1);
  addExpense(foodId, "Food Store", 200, 2);
  addExpense(restaurantsId, "Cafe", 120, 3);
});

describe("home category scroll", () => {
  it("reuses the snapshot the route already read instead of grouping spend twice", () => {
    const snapshot = home.getCategorySnapshot(workspaceId, "2026-03-01", "2026-03-31", 100);
    expect(snapshot.map((item) => item.name)).toEqual(["Food", "Restaurants"]);

    const scroll = home.getCategoryScroll(workspaceId, "2026-03-01", "2026-03-31", 6, snapshot);
    expect(scroll.map((item) => item.name)).toEqual(["Food", "Restaurants"]);
    expect(scroll.find((item) => item.name === "Food")?.spent).toBe(500);
    expect(home.getCategoryScroll(workspaceId, "2026-03-01", "2026-03-31", 6, [])).toEqual([]);
  });

  it("keeps the icon, six-month trend and top merchants for each block", () => {
    const snapshot = home.getCategorySnapshot(workspaceId, "2026-03-01", "2026-03-31", 100);
    const scroll = home.getCategoryScroll(workspaceId, "2026-03-01", "2026-03-31", 6, snapshot);
    const food = scroll.find((item) => item.name === "Food");
    expect(food?.icon).toBe("utensils");
    expect(food?.trend).toHaveLength(6);
    expect(food?.trend.at(-1)).toBe(500);
    expect(food?.trend[0]).toBe(0);
    expect(food?.topMerchants).toEqual([
      { merchant: "Groceries Store", amount: 300 },
      { merchant: "Food Store", amount: 200 },
    ]);
  });

  it("can still compute its own snapshot for callers that do not pass one", () => {
    const scroll = home.getCategoryScroll(workspaceId, "2026-03-01", "2026-03-31", 6);
    expect(scroll.find((item) => item.name === "Restaurants")?.spent).toBe(120);
  });
});
