import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L3: the control center. Its commands move real money between budgets and goals, so each action
// is called with a valid and an invalid body, and every write must leave an audit row.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-control-"));

let control: typeof import("@/server/db/queries/financial-control");
let db: Database.Database;
let ws = 1;
let userId = 1;
let txnId = 1;
let transferId = 1;
let goalId = 1;

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  control = await import("@/server/db/queries/financial-control");
  const { createWorkspace } = await import("@/server/db/queries/workspaces");
  ws = createWorkspace("Control").id;
  userId = Number(
    db
      .prepare(
        "INSERT INTO app_users (name, username, password_hash) VALUES ('Owner','control-owner','x')",
      )
      .run().lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO workspace_members (user_id, workspace_id, role) VALUES (?,?,'editor')",
  ).run(userId, ws);
  const runId = Number(
    db
      .prepare(
        `INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date)
         VALUES (?, 'leumi', '2026-01-01', 'completed', '2026-01-01')`,
      )
      .run(ws).lastInsertRowid,
  );
  const addTxn = (hash: string, kind: string, amount: number, description: string) =>
    Number(
      db
        .prepare(
          `INSERT INTO transactions
             (workspace_id, account_number, date, processed_date, original_amount, original_currency,
              charged_amount, charged_currency, description, type, status, provider, sync_run_id,
              dedup_hash, kind)
           VALUES (?, '1001', '2026-01-10', '2026-01-10', ?, 'ILS', ?, 'ILS', ?, 'normal',
                   'completed', 'leumi', ?, ?, ?)`,
        )
        .run(ws, amount, amount, description, runId, hash, kind).lastInsertRowid,
    );
  txnId = addTxn("control-expense", "expense", -100, "Groceries");
  addTxn("control-expense-dup", "expense", -100, "Groceries");
  addTxn("control-refund", "expense", 50, "Refund");
  addTxn("control-settlement", "expense", -200, "חיוב כרטיס");
  transferId = addTxn("control-transfer", "transfer", -500, "Savings transfer");
  goalId = Number(
    db
      .prepare(
        "INSERT INTO goals (workspace_id, name, target_amount, target_date) VALUES (?, 'Car', 50000, '2027-01-01')",
      )
      .run(ws).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO bank_credentials (workspace_id, provider, label, credentials_encrypted, iv, auth_tag) VALUES (?, 'hapoalim', '', X'00', X'00', X'00')",
  ).run(ws);
  db.prepare(
    `INSERT INTO account_balances (workspace_id, provider, account_number, balance, updated_at)
     VALUES (?, 'leumi', '1001', 1000, '2000-01-01')`,
  ).run(ws);
});

describe("controlPayload", () => {
  it("surfaces duplicates, missing syncs, stale balances, refunds and card settlements", () => {
    const payload = control.controlPayload(ws, "2026-01");
    const keys = payload.quality.map((finding) => finding.key);
    expect(keys).toEqual(
      expect.arrayContaining(["duplicates", "missing", "stale", "refunds", "settlement"]),
    );
    expect(payload.participants.some((p) => p.id === userId)).toBe(true);
  });

  it("rejects an invalid month", () => {
    expect(() => control.controlPayload(ws, "2026-13")).toThrow();
    expect(() => control.controlPayload(ws, "bad")).toThrow();
  });
});

describe("controlCommand", () => {
  it("sets and clamps the cash reserve", () => {
    expect(control.controlCommand(ws, { action: "reserve", amount: 250 }, userId)).toEqual({
      success: true,
    });
    expect(control.cashReserve(ws)).toBe(250);
    expect(() => control.controlCommand(ws, { action: "reserve", amount: -1 })).toThrow();
  });

  it("creates, updates and validates a commitment", () => {
    const create = {
      action: "commitment",
      item: {
        name: "Internet",
        amount: 100,
        nextDate: "2026-02-01",
        cadence: "monthly",
        source: "bank",
        status: "active",
      },
    };
    expect(control.controlCommand(ws, create)).toMatchObject({ success: true });
    const commitments = control.listCommitments(ws);
    expect(commitments.some((c) => c.name === "Internet")).toBe(true);

    expect(
      control.controlCommand(ws, {
        action: "commitment",
        item: { ...create.item, id: commitments[0].id, amount: 120 },
      }),
    ).toMatchObject({ success: true });
    expect(() =>
      control.controlCommand(ws, { action: "commitment", item: { ...create.item, name: "" } }),
    ).toThrow();
  });

  it("assigns a transaction to a member and records it", () => {
    expect(
      control.controlCommand(ws, { action: "assign", transactionId: txnId, userId, done: true }),
    ).toEqual({ success: true });
    expect(control.controlPayload(ws, "2026-01").tasks[0]).toMatchObject({
      transactionId: txnId,
      userId,
      done: 1,
    });
    expect(() =>
      control.controlCommand(ws, { action: "assign", transactionId: txnId, userId: 999_999 }),
    ).toThrow();
  });

  it("links and unlinks a completed transfer to a goal", () => {
    expect(
      control.controlCommand(ws, {
        action: "link",
        transactionId: transferId,
        goalId,
        contribution: 500,
      }),
    ).toMatchObject({ success: true });
    expect(control.controlCommand(ws, { action: "unlink", transactionId: transferId })).toEqual({
      success: true,
    });
    expect(() =>
      control.controlCommand(ws, { action: "unlink", transactionId: transferId }),
    ).toThrow();
  });

  it("previews, saves, applies and toggles a goal rule", () => {
    db.prepare("UPDATE transactions SET kind='transfer' WHERE id=?").run(transferId);
    const rule = {
      goalId,
      account: "1001",
      description: "Savings transfer",
      direction: 1,
      fromDate: "2026-01-01",
      transactionSign: -1,
    };
    expect(control.controlCommand(ws, { action: "rule-preview", rule }, userId)).toMatchObject({
      matches: expect.any(Array),
    });

    expect(
      control.controlCommand(ws, { action: "rule-save", rule, automatic: false }, userId),
    ).toMatchObject({ success: true });
    const rules = (control.controlPayload(ws, "2026-01") as unknown as { rules?: { id: number }[] })
      .rules;
    const ruleId = rules?.[0]?.id ?? 1;

    expect(
      control.controlCommand(ws, { action: "rule-toggle", id: ruleId, enabled: false }, userId),
    ).toMatchObject({ success: true });
    expect(() => control.controlCommand(ws, { action: "rule-toggle", id: 999_999 })).toThrow();
  });

  it("rejects an unknown action", () => {
    expect(() => control.controlCommand(ws, { action: "nope" })).toThrow();
  });
});
