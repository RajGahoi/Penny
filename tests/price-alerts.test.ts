import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import {
  createPriceAlert,
  deletePriceAlert,
  evaluatePriceAlerts,
  listPriceAlerts,
} from "@/server/db/queries/price-alerts";

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
});
afterEach(() => holder.db.close());

describe("price alerts", () => {
  it("creates, lists and deletes one alert", () => {
    const alert = createPriceAlert(1, "aapl", "above", 200);
    expect(alert).toMatchObject({ symbol: "AAPL", direction: "above", price: 200, active: true });
    expect(listPriceAlerts(1)).toHaveLength(1);
    expect(deletePriceAlert(1, alert!.id)).toBe(true);
    expect(listPriceAlerts(1)).toEqual([]);
  });

  it("triggers above and below thresholds once", () => {
    const above = createPriceAlert(1, "AAPL", "above", 200)!;
    const below = createPriceAlert(1, "AAPL", "below", 100)!;
    const quotes = new Map([["AAPL", { price: 210 }]]);
    expect(evaluatePriceAlerts(1, quotes).map((a) => a.id)).toEqual([above.id]);
    expect(listPriceAlerts(1).find((a) => a.id === above.id)?.active).toBe(false);
    expect(listPriceAlerts(1).find((a) => a.id === below.id)?.active).toBe(true);
    expect(evaluatePriceAlerts(1, quotes)).toEqual([]);
  });

  it("re-arms a duplicate alert and rejects invalid input", () => {
    createPriceAlert(1, "AAPL", "above", 200);
    const a = createPriceAlert(1, "AAPL", "above", 200)!;
    evaluatePriceAlerts(1, new Map([["AAPL", { price: 250 }]]));
    expect(listPriceAlerts(1)[0].active).toBe(false);
    const rearmed = createPriceAlert(1, "AAPL", "above", 200)!;
    expect(rearmed.id).toBe(a.id);
    expect(rearmed.active).toBe(true);
    expect(createPriceAlert(1, "BAD SYMBOL", "above", 10)).toBeNull();
    expect(createPriceAlert(1, "AAPL", "above", 0)).toBeNull();
  });
});
