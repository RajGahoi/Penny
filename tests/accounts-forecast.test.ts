import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L1/L3: the 90-day account forecast. It decides which bank pays each card and where salary lands,
// so an empty workspace must return null, a saved link must win over the inference, and a mapping
// to an account that no longer exists must be refused.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-accounts-"));

let forecast: typeof import("@/server/insights/accounts-forecast");
let db: Database.Database;
let workspace = 1;
let runId = 1;

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  forecast = await import("@/server/insights/accounts-forecast");
  workspace = Number(
    db.prepare("INSERT INTO workspaces (name, slug) VALUES ('Forecast', 'forecast')").run()
      .lastInsertRowid,
  );
  runId = Number(
    db
      .prepare(
        `INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date)
         VALUES (?, 'max', '2026-01-01', 'completed', '2026-01-01')`,
      )
      .run(workspace).lastInsertRowid,
  );
});

function addBalance(account: string, provider: string, balance: number): void {
  db.prepare(
    `INSERT INTO account_balances (workspace_id, provider, account_number, balance, drift, updated_at)
     VALUES (?, ?, ?, ?, NULL, '2026-01-14')`,
  ).run(workspace, provider, account, balance);
}

function addCard(card: string, provider: string, date: string, amount: number): void {
  db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        kind, dedup_hash)
     VALUES (?, ?, ?, ?, ?, 'ILS', ?, 'ILS', 'Card charge', 'normal', 'completed', ?, ?, 'expense', ?)`,
  ).run(workspace, card, date, date, amount, amount, provider, runId, `card-${card}-${date}`);
}

describe("buildAccountsForecast", () => {
  it("returns null when the workspace has no synced bank balance", () => {
    expect(forecast.buildAccountsForecast(workspace, "2026-01-15")).toBeNull();
  });

  it("builds a payload with banks, cards and inferred card links", () => {
    addBalance("1001", "leumi", 12_000);
    addBalance("2002", "hapoalim", 4_000);
    addCard("9999", "max", "2026-01-05", -500);
    addCard("8888", "isracard", "2026-01-06", -300);

    const payload = forecast.buildAccountsForecast(workspace, "2026-01-15", 30);
    expect(payload).not.toBeNull();
    expect(payload!.accounts.length).toBeGreaterThanOrEqual(2);
    expect(payload!.cardBanks.length).toBeGreaterThanOrEqual(2);
    expect(payload!.cardBanks.every((link) => link.inferred)).toBe(true);
  });

  it("saves only a link between an existing card and an existing bank", () => {
    expect(forecast.saveCardBankMapping(workspace, "9999", "1001")).toBe(true);
    expect(forecast.saveCardBankMapping(workspace, "9999", "missing-bank")).toBe(false);
    expect(forecast.saveCardBankMapping(workspace, "missing-card", "1001")).toBe(false);

    const payload = forecast.buildAccountsForecast(workspace, "2026-01-15", 30)!;
    const linked = payload.cardBanks.find((link) => link.card === "9999");
    expect(linked).toMatchObject({ bank: "1001", inferred: false });

    expect(forecast.saveCardBankMapping(workspace, "9999", null)).toBe(true);
    const after = forecast.buildAccountsForecast(workspace, "2026-01-15", 30)!;
    expect(after.cardBanks.find((link) => link.card === "9999")?.inferred).toBe(true);
  });

  it("ignores a stored mapping that points at a removed bank", async () => {
    const { setWorkspaceSetting } = await import("@/server/db/queries/settings");
    setWorkspaceSetting(workspace, "forecast_card_banks", JSON.stringify({ "9999": "gone" }));
    const payload = forecast.buildAccountsForecast(workspace, "2026-01-15", 30)!;
    expect(payload.cardBanks.find((link) => link.card === "9999")?.bank).not.toBe("gone");
  });
});
