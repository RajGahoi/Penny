import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import { dismissReconciliation, reconciliationItems } from "@/server/db/queries/reconciliation";

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db
    .prepare(
      "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'leumi', datetime('now'), 'completed', '2026-01-01')",
    )
    .run();
  holder.db
    .prepare(
      "INSERT INTO account_balances (workspace_id, provider, account_number, balance, drift, as_of) VALUES (1, 'leumi', '1234', 500, 25, '2026-06-01')",
    )
    .run();
  holder.db
    .prepare(
      `INSERT INTO transactions
         (workspace_id, account_number, date, processed_date, original_amount, original_currency,
          charged_amount, charged_currency, description, type, status, provider, sync_run_id,
          dedup_hash, kind)
       VALUES (1, '1234', '2026-06-02', '2026-06-02', -20, 'ILS', -20, 'ILS', 'Coffee',
         'normal', 'completed', 'leumi', 1, 'recon-1', 'expense')`,
    )
    .run();
});
afterEach(() => holder.db.close());

describe("reconciliation", () => {
  it("lists a drifting account with the transactions after its balance date", () => {
    expect(reconciliationItems(1)).toMatchObject([
      {
        provider: "leumi",
        accountNumber: "1234",
        drift: 25,
        asOf: "2026-06-01",
        transactions: [{ description: "Coffee", amount: -20 }],
      },
    ]);
  });

  it("dismisses one key without hiding another account", () => {
    const [item] = reconciliationItems(1);
    expect(dismissReconciliation(1, item.key)).toBe(true);
    expect(reconciliationItems(1)).toEqual([]);
    holder.db
      .prepare(
        "INSERT INTO account_balances (workspace_id, provider, account_number, balance, drift, as_of) VALUES (1, 'max', '9999', 100, -5, '2026-06-03')",
      )
      .run();
    expect(reconciliationItems(1)).toHaveLength(1);
  });
});
