import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let feed: typeof import("@/server/insights/suggestion-feed");
let db: typeof import("@/server/db");
let assets: typeof import("@/server/db/queries/assets");
let categories: typeof import("@/server/db/queries/categories");
let manual: typeof import("@/server/db/queries/manual-transactions");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-feed-"));
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  db = dbModule;
  feed = await import("@/server/insights/suggestion-feed");
  assets = await import("@/server/db/queries/assets");
  categories = await import("@/server/db/queries/categories");
  manual = await import("@/server/db/queries/manual-transactions");

  const donation = categories.getCategoryByName(1, "Donations");
  if (donation) {
    manual.createManualTransaction(
      db.getDb(),
      1,
      {
        kind: "expense",
        amount: 100,
        date: "2026-11-10",
        description: "Donation",
        account: "cash",
      },
      [],
    );
    db.getDb()
      .prepare(
        "UPDATE transactions SET category_id = ? WHERE workspace_id = 1 AND description = 'Donation'",
      )
      .run(donation.id);
  }
  const other = categories.getAllCategories(1)[0];
  if (other) {
    db.getDb()
      .prepare(
        `INSERT INTO category_corrections
           (workspace_id, merchant_key, description, ai_category_id, user_category_id, kind)
         VALUES (1, 'shop', 'Shop', ?, ?, 'expense')`,
      )
      .run(other.id, other.id);
  }
  for (const month of ["2026-07", "2026-08", "2026-09", "2026-10"]) {
    manual.createManualTransaction(
      db.getDb(),
      1,
      {
        kind: "income",
        amount: 10000,
        date: month + "-10",
        description: "Salary",
        account: "cash",
      },
      [],
    );
  }
  for (const date of ["2026-11-05", "2026-11-05"]) {
    manual.createManualTransaction(
      db.getDb(),
      1,
      { kind: "expense", amount: 250.4, date, description: "Supermarket deal", account: "cash" },
      [],
    );
  }
  assets.createAssets(1, [
    {
      name: "Checking",
      type: "cash",
      currency: "ILS",
      symbol: null,
      quantity: null,
      manualValue: 5000,
      costBasis: null,
      liquid: true,
      note: null,
      feeDeposit: null,
      feeBalance: null,
      monthlyDeposit: null,
      interestRate: null,
      monthlyPayment: null,
    },
  ]);
  db.getDb()
    .prepare("INSERT INTO dismissed_suggestions (workspace_id, key) VALUES (1, 'payday:10')")
    .run();
});

describe("suggestion feed", () => {
  it("reads donations, rules, assets and dismissed suggestions", async () => {
    const payload = await feed.buildSuggestionFeed(1, "2026-11-30");
    expect(Array.isArray(payload.suggestions)).toBe(true);
    expect(payload.coverage.score).toBeGreaterThan(0);
    expect(payload.suggestions.length).toBeGreaterThan(0);
    expect(payload.dismissed).toContain("payday:10");
  });
});
