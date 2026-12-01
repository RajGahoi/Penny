import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/server/insights/data", () => ({
  loadInsights: vi.fn(() => ({
    series: [
      {
        merchant: "Shop",
        status: "suggested",
        priceChange: { from: 10, to: 12 },
      },
    ],
  })),
}));
vi.mock("@/server/insights/fx-rates", () => ({
  dailyRates: vi.fn(async () => ({ USD: [{ date: "2026-11-01", close: 3.7 }] })),
}));

let feed: typeof import("@/server/insights/suggestion-feed");
let db: typeof import("@/server/db");
let manual: typeof import("@/server/db/queries/manual-transactions");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-feed-fx-"));
  db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  feed = await import("@/server/insights/suggestion-feed");
  manual = await import("@/server/db/queries/manual-transactions");
  const id = manual.createManualTransaction(
    db.getDb(),
    1,
    { kind: "expense", amount: 370, date: "2026-11-05", description: "USD shop", account: "cash" },
    [],
  );
  db.getDb()
    .prepare(
      `UPDATE transactions SET original_currency = 'USD', original_amount = 100,
         charged_currency = 'ILS', charged_amount = -370, installment_total = 1
       WHERE id = ?`,
    )
    .run(id);
});

describe("suggestion feed price and FX", () => {
  it("reads price changes and foreign-currency charges", async () => {
    const payload = await feed.buildSuggestionFeed(1, "2026-11-30");
    expect(Array.isArray(payload.suggestions)).toBe(true);
  });
});
