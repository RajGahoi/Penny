import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import { netWorthReport } from "@/server/db/queries/reports";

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

describe("net worth report", () => {
  it("builds monthly net worth and saved-versus-market drivers", () => {
    const asset = Number(
      holder.db
        .prepare(
          "INSERT INTO assets (workspace_id, name, type, currency, symbol, quantity, manual_value) VALUES (1, 'Portfolio', 'stock', 'ILS', 'AAA', 1, 1000)",
        )
        .run().lastInsertRowid,
    );
    holder.db
      .prepare(
        "INSERT INTO asset_snapshots (asset_id, date, value_ils) VALUES (?, '2026-01-31', 1000)",
      )
      .run(asset);
    holder.db
      .prepare(
        "INSERT INTO asset_snapshots (asset_id, date, value_ils) VALUES (?, '2026-02-28', 1200)",
      )
      .run(asset);
    const add = (amount: number, kind: "income" | "expense", date: string) =>
      holder.db
        .prepare(
          `INSERT INTO transactions
             (workspace_id, account_number, date, processed_date, original_amount, original_currency,
              charged_amount, charged_currency, description, type, status, provider, sync_run_id,
              dedup_hash, kind)
           VALUES (1, 'A1', ?, ?, ?, 'ILS', ?, 'ILS', 'x', 'normal', 'completed', 'manual', 1, ?, ?)`,
        )
        .run(date, date, amount, amount, `${kind}-${date}`, kind);
    add(1000, "income", "2026-02-01");
    add(-200, "expense", "2026-02-02");

    const report = netWorthReport(1, "2026-03-15", 3);
    expect(report.history.at(-1)).toEqual({ date: "2026-02-01", netWorth: 1200 });
    expect(report.drivers.at(-1)).toMatchObject({ month: "2026-02", change: 200, saved: 800 });
  });

  it("returns an empty report for a workspace with no assets", () => {
    expect(netWorthReport(1, "2026-03-15", 3)).toEqual({ history: [], drivers: [] });
  });
});
