import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATIONS = path.join(process.cwd(), "src/server/db/migrations");
const tempDirs: string[] = [];
const databases: Database.Database[] = [];

let db: ReturnType<typeof import("@/server/db/index").getDb>;
let identity: typeof import("@/server/lib/external-identity");
let workspaceId: number;
let syncRunId: number;

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-external-id-"));
  db = (await import("@/server/db/index")).getDb();
  identity = await import("@/server/lib/external-identity");

  db.prepare("DELETE FROM transaction_allocations").run();
  db.prepare("DELETE FROM transactions").run();
  db.prepare("DELETE FROM external_account_links").run();
  db.prepare("DELETE FROM accounts").run();
  workspaceId = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  syncRunId = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'manual', datetime('now'), 'completed', '2026-01-01')",
      )
      .run(workspaceId).lastInsertRowid,
  );
});

afterAll(() => {
  for (const database of databases) {
    try {
      database.close();
    } catch {
      // Already closed.
    }
  }
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});

describe("external account identity", () => {
  it("keeps the same external id on one account and one link", () => {
    const first = identity.linkExternalAccount({
      workspaceId,
      source: "financy",
      externalAccountId: "ext-1",
      maskedNumber: "1234",
      currency: "ILS",
      institution: "Hapoalim",
      label: "Checking",
    });
    const second = identity.linkExternalAccount({
      workspaceId,
      source: "financy",
      externalAccountId: "ext-1",
      currency: "ILS",
    });

    expect(second.account.id).toBe(first.account.id);
    expect(second.link.id).toBe(first.link.id);
    expect(
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM external_account_links WHERE source = 'financy' AND external_account_id = 'ext-1'",
        )
        .get(),
    ).toEqual({ count: 1 });
  });

  it("keeps two providers with the same masked number as two accounts", () => {
    const financy = identity.linkExternalAccount({
      workspaceId,
      source: "financy",
      externalAccountId: "ext-2",
      maskedNumber: "9999",
      currency: "ILS",
    });
    const moneytor = identity.linkExternalAccount({
      workspaceId,
      source: "moneytor",
      externalAccountId: "ext-2",
      maskedNumber: "9999",
      currency: "ILS",
    });

    expect(moneytor.account.id).not.toBe(financy.account.id);
    expect(financy.account.provider).toBe("financy");
    expect(moneytor.account.provider).toBe("moneytor");
  });

  it("records a changed currency on the link and leaves the account alone", () => {
    const { account, link } = identity.linkExternalAccount({
      workspaceId,
      source: "financy",
      externalAccountId: "ext-3",
      maskedNumber: "7777",
      currency: "ILS",
    });
    const changed = identity.linkExternalAccount({
      workspaceId,
      source: "financy",
      externalAccountId: "ext-3",
      currency: "USD",
      connectionId: "conn-1",
    });

    expect(changed.account.id).toBe(account.id);
    expect(changed.link.currency).toBe("USD");
    expect(changed.link.connectionId).toBe("conn-1");
    expect(changed.account.currency).toBe("ILS");
    expect(link.currency).toBe("ILS");
  });

  it("attaches a stable external id to a transaction and refuses to move it", () => {
    const addTransaction = (hash: string) =>
      Number(
        db
          .prepare(
            `INSERT INTO transactions
               (workspace_id, account_number, date, processed_date, original_amount, original_currency,
                charged_amount, charged_currency, description, type, status, provider, sync_run_id,
                dedup_hash, kind)
             VALUES (?, '1234', '2026-02-01', '2026-02-01', -10, 'ILS', -10, 'ILS', 'Shop',
               'normal', 'completed', 'financy', ?, ?, 'expense')`,
          )
          .run(workspaceId, syncRunId, hash).lastInsertRowid,
      );
    const a = addTransaction("external-a");
    const b = addTransaction("external-b");

    expect(identity.attachTransactionExternalId(workspaceId, a, "financy", "tx-1")).toBe(true);
    expect(identity.findTransactionByExternalId(workspaceId, "financy", "tx-1")).toEqual({ id: a });
    expect(identity.attachTransactionExternalId(workspaceId, b, "financy", "tx-1")).toBe(false);
    expect(identity.findTransactionByExternalId(workspaceId, "financy", "tx-1")).toEqual({ id: a });
    expect(identity.findTransactionByExternalId(workspaceId, "financy", "missing")).toBeNull();
  });
});

describe("migration 098", () => {
  it("adds the link table and backfills Wise identifiers on an existing database", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-external-migration-"));
    tempDirs.push(dir);
    const legacy = new Database(path.join(dir, "probe.db"));
    databases.push(legacy);
    legacy.pragma("foreign_keys = ON");

    const files = fs
      .readdirSync(MIGRATIONS)
      .filter((file) => file.endsWith(".sql") && file < "098")
      .sort();
    for (const file of files) legacy.exec(fs.readFileSync(path.join(MIGRATIONS, file), "utf8"));

    const syncRunIdLegacy = Number(
      legacy
        .prepare(
          "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (1, 'wise', datetime('now'), 'completed', '2026-01-01')",
        )
        .run().lastInsertRowid,
    );
    const insert = legacy.prepare(
      `INSERT INTO transactions
         (workspace_id, account_number, date, processed_date, original_amount, original_currency,
          charged_amount, charged_currency, description, type, status, provider, sync_run_id,
          dedup_hash, kind, identifier)
       VALUES (1, 'W1', '2026-01-01', '2026-01-01', -5, 'ILS', -5, 'ILS', ?, 'normal', 'completed',
         ?, ?, ?, 'expense', ?)`,
    );
    insert.run("Wise row", "wise", syncRunIdLegacy, "h1", "wise-tx-1");
    insert.run("Bank row", "leumi", syncRunIdLegacy, "h2", "leumi-tx-1");

    legacy.exec(fs.readFileSync(path.join(MIGRATIONS, "098_external_identity.sql"), "utf8"));

    const rows = legacy
      .prepare("SELECT provider, external_source, external_id FROM transactions ORDER BY id")
      .all() as { provider: string; external_source: string | null; external_id: string | null }[];
    expect(rows[0]).toEqual({
      provider: "wise",
      external_source: "wise",
      external_id: "wise-tx-1",
    });
    expect(rows[1]).toEqual({
      provider: "leumi",
      external_source: null,
      external_id: null,
    });
    const linkTable = legacy
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'external_account_links'",
      )
      .get();
    expect(linkTable).toEqual({ name: "external_account_links" });
  });
});
