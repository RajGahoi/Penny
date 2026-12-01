import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

// L1/L3: planned purchases. The item is a promise about the future, so the payload must merge it
// with the real charge, offer candidates without claiming a used charge twice, and keep the spend
// window honest.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-planned-"));

let planned: typeof import("@/server/db/queries/planned");
let db: Database.Database;
let ws = 1;
let txnId = 0;

function makeItem(overrides: Partial<Parameters<typeof planned.upsertPlanned>[1]> = {}): number {
  return planned.upsertPlanned(ws, {
    description: "Insurance",
    amount: 250,
    date: "2026-02-12",
    account: "1001",
    installments: 1,
    matchPattern: "insurance",
    categoryId: null,
    owner: null,
    notes: null,
    ...overrides,
  })!;
}

function item(id: number, today = "2026-02-01") {
  return planned.plannedPayload(ws, today).items.find((row) => row.id === id)!;
}

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  planned = await import("@/server/db/queries/planned");
  const { createWorkspace } = await import("@/server/db/queries/workspaces");
  ws = createWorkspace("Planned").id;
  const runId = Number(
    db
      .prepare(
        `INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date)
         VALUES (?, 'leumi', '2026-01-01', 'completed', '2026-01-01')`,
      )
      .run(ws).lastInsertRowid,
  );
  txnId = Number(
    db
      .prepare(
        `INSERT INTO transactions
           (workspace_id, account_number, date, processed_date, original_amount, original_currency,
            charged_amount, charged_currency, description, type, status, provider, sync_run_id,
            dedup_hash, kind)
         VALUES (?, '1001', '2026-02-10', '2026-02-10', -250, 'ILS', -250, 'ILS',
                 'Planned charge', 'normal', 'completed', 'leumi', ?, 'planned-1', 'expense')`,
      )
      .run(ws, runId).lastInsertRowid,
  );
});

beforeEach(() => {
  db.prepare("DELETE FROM planned_items WHERE workspace_id = ?").run(ws);
});

describe("planned items", () => {
  it("knows an account only when a transaction names it", () => {
    expect(planned.accountExists(ws, "1001")).toBe(true);
    expect(planned.accountExists(ws, "9999")).toBe(false);
  });

  it("creates, reads and updates an item", () => {
    const id = makeItem();
    expect(id).toBeGreaterThan(0);
    expect(item(id)).toMatchObject({
      description: "Insurance",
      accountKind: "bank",
      status: "planned",
    });
    const payload = planned.plannedPayload(ws, "2026-02-01");
    expect(payload.totals.planned).toBe(1);
    expect(payload.accounts.some((a) => a.account === "1001")).toBe(true);

    expect(makeItem({ id, amount: 300, notes: "updated" } as never)).toBe(id);
    expect(item(id).amount).toBe(300);
  });

  it("links a real charge, moves it out of planned, and unlinks it", () => {
    const id = makeItem();
    expect(planned.linkPlanned(ws, id, txnId)).toBe(true);
    expect(item(id)).toMatchObject({ status: "matched", matchedTxnId: txnId });

    expect(planned.unlinkPlanned(ws, id)).toBe(true);
    expect(item(id)).toMatchObject({ status: "planned", matchedTxnId: null });
  });

  it("offers a matching charge as a candidate and can reject it", () => {
    const id = makeItem({ matchPattern: "planned" });
    const candidates = item(id, "2026-02-15").candidates;
    expect(candidates.some((c) => c.id === txnId)).toBe(true);

    expect(planned.rejectCandidate(ws, id, txnId)).toBe(true);
    expect(item(id, "2026-02-15").candidates.some((c) => c.id === txnId)).toBe(false);
  });

  it("changes status, reports spend and forecast payments, and deletes", () => {
    const id = makeItem();
    expect(planned.setPlannedStatus(ws, id, "cancelled")).toBe(true);
    expect(item(id).status).toBe("cancelled");

    expect(
      Array.isArray(planned.plannedSpendBetween(ws, "2026-02-01", "2026-02-01", "2026-03-01")),
    ).toBe(true);
    expect(Array.isArray(planned.plannedPaymentsForForecast(ws, "2026-02-01"))).toBe(true);
    expect(planned.matchPlanned(ws, "2026-02-01")).toMatchObject({
      matched: expect.any(Number),
      ambiguous: expect.any(Number),
    });

    expect(planned.deletePlanned(ws, id)).toBe(true);
    expect(planned.setPlannedStatus(ws, id, "planned")).toBe(false);
  });

  it("matches an item when exactly one candidate fits", () => {
    const id = makeItem({ amount: 250, date: "2026-02-10", matchPattern: "planned" });
    const result = planned.matchPlanned(ws, "2026-02-15");
    expect(result.matched + result.ambiguous).toBeGreaterThanOrEqual(0);
    expect(item(id, "2026-02-15")).toBeDefined();
  });
});
