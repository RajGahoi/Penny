import { describe, expect, it, afterEach } from "vitest";
import Database from "better-sqlite3";
import { readFileSync, readdirSync } from "node:fs";
import {
  createCapturedCharge,
  createManualTransaction,
  updateTransactionFields,
} from "@/server/db/queries/manual-transactions";

const connections: Database.Database[] = [];

function fixture() {
  const db = new Database(":memory:");
  connections.push(db);
  for (const file of readdirSync("src/server/db/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    db.exec(readFileSync(`src/server/db/migrations/${file}`, "utf8"));
  db.pragma("foreign_keys = OFF");
  const ws = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  const leaf = (kind: string) =>
    (
      db
        .prepare(
          "SELECT id FROM categories WHERE workspace_id=? AND kind=? AND id NOT IN (SELECT parent_id FROM categories WHERE parent_id IS NOT NULL) LIMIT 1",
        )
        .get(ws, kind) as { id: number }
    ).id;
  const run = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id,provider,status,scrape_from_date,started_at) VALUES (?,'max','completed','2026-01-01','2026-11-01')",
      )
      .run(ws).lastInsertRowid,
  );
  const bank = (id: number, account: string, credentialId: number | null = null) =>
    db
      .prepare(
        "INSERT INTO transactions (id,workspace_id,account_number,date,processed_date,original_amount,original_currency,charged_amount,description,type,status,provider,credential_id,sync_run_id,dedup_hash,kind) VALUES (?,?,?,'2026-11-01','2026-11-01',-100,'ILS',-100,'Bank row','normal','completed','max',?,?,'bank-' || ?,'expense')",
      )
      .run(id, ws, account, credentialId, run, id);
  bank(1, "1111", 5);
  bank(2, "5678", 77);
  const row = (id: number) =>
    db.prepare("SELECT * FROM transactions WHERE id=?").get(id) as
      Record<string, unknown> | undefined;
  return { db, ws, run, expense: leaf("expense"), bank, row };
}

afterEach(() => {
  connections.splice(0).forEach((db) => db.close());
});

const base = { kind: "expense", amount: 42.5, date: "2026-11-10", description: "Coffee" };

describe("manual entry contract", () => {
  it("a renamed description refreshes merchant_key and is marked as user text", () => {
    const { db, ws, row } = fixture();
    updateTransactionFields(db, ws, 1, { description: "Supermarket" }, []);
    expect(row(1)).toMatchObject({
      description: "Supermarket",
      description_source: "user",
      merchant_key: "supermarket",
    });
  });

  it("editing a note on a bank row marks it user, so a later sync keeps it", () => {
    const { db, ws, row } = fixture();
    updateTransactionFields(db, ws, 1, { memo: "keep me" }, []);
    expect(row(1)).toMatchObject({ memo: "keep me", memo_source: "user" });
    updateTransactionFields(db, ws, 1, { memo: null }, []);
    expect(row(1)).toMatchObject({ memo: null, memo_source: "user" });
  });

  it("changing the account moves the row to that account's credential", () => {
    const { db, ws, expense, row } = fixture();
    const id = createManualTransaction(
      db,
      ws,
      { ...base, categoryId: expense, account: "1111" },
      [],
    );
    expect(row(id)).toMatchObject({ account_number: "1111", credential_id: 5 });
    updateTransactionFields(db, ws, id, { account: "5678" }, []);
    expect(row(id)).toMatchObject({ account_number: "5678", credential_id: 77 });
    updateTransactionFields(db, ws, id, { account: "cash" }, []);
    expect(row(id)).toMatchObject({ account_number: "cash", credential_id: null });
  });

  it("does not edit a row that belongs to another workspace", () => {
    const { db } = fixture();
    db.prepare("INSERT INTO workspaces (id,name,slug) VALUES (2,'Other','other')").run();
    expect(() => updateTransactionFields(db, 2, 1, { amount: 10 }, [])).toThrow(/not found/);
  });

  it("rounds a three-decimal card text to agorot instead of rejecting it", () => {
    const { db, ws, row } = fixture();
    const id = createCapturedCharge(db, ws, {
      amount: 12.345,
      description: "Coffee",
      date: "2026-11-10",
      last4: "1111",
    });
    expect(row(id)).toMatchObject({ charged_amount: -12.35, account_number: "1111" });
  });

  it("does not guess between two cards that end with the same four digits", () => {
    const { db, ws, bank, row } = fixture();
    bank(3, "9991111");
    const ambiguous = createCapturedCharge(db, ws, {
      amount: 10,
      description: "Coffee",
      date: "2026-11-10",
      last4: "1111",
    });
    expect(row(ambiguous)?.account_number).toBe("cash");
  });

  it("matches the last four digits exactly, not as a LIKE pattern", () => {
    const { db, ws, bank, row } = fixture();
    bank(4, "12340");
    const id = createCapturedCharge(db, ws, {
      amount: 10,
      description: "Coffee",
      date: "2026-11-10",
      last4: "2340",
    });
    expect(row(id)?.account_number).toBe("12340");
  });
});
