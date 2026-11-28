import { beforeAll, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

let insertTransactions: typeof import("@/server/db/queries/transactions").insertTransactions;
let insertFileImport: typeof import("@/server/db/queries/transactions").insertFileImport;
let createLegacySyncRun: typeof import("@/server/db/queries/imports").createLegacySyncRun;

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-sync-identity-"));
  insertTransactions = (await import("@/server/db/queries/transactions")).insertTransactions;
  insertFileImport = (await import("@/server/db/queries/transactions")).insertFileImport;
  createLegacySyncRun = (await import("@/server/db/queries/imports")).createLegacySyncRun;
});

const txn = {
  accountNumber: "5555",
  date: "2026-11-20T22:00:00.000Z",
  processedDate: "2026-11-20T22:00:00.000Z",
  originalAmount: -50,
  originalCurrency: "ILS",
  chargedAmount: -50,
  description: "Same merchant",
  type: "normal" as const,
  status: "completed" as const,
};

describe("sync dedup account identity", () => {
  it("stores the same row on two providers that share an account number", async () => {
    const first = insertTransactions(
      1,
      [txn],
      "leumi",
      null as unknown as number,
      createLegacySyncRun(1, null),
    );
    const second = insertTransactions(
      1,
      [txn],
      "hapoalim",
      null as unknown as number,
      createLegacySyncRun(1, null),
    );
    expect(first).toMatchObject({ added: 1 });
    expect(second).toMatchObject({ added: 1 });
    const { getDb } = await import("@/server/db");
    const rows = getDb()
      .prepare(
        `SELECT provider, account_id AS accountId, dedup_hash AS hash
         FROM transactions WHERE workspace_id = 1 AND account_number = '5555'
         ORDER BY provider`,
      )
      .all() as { provider: string; accountId: number; hash: string }[];
    expect(rows.map((row) => row.provider)).toEqual(["hapoalim", "leumi"]);
    expect(new Set(rows.map((row) => row.hash)).size).toBe(2);
    const accounts = getDb()
      .prepare("SELECT id, provider FROM accounts WHERE workspace_id = 1 AND number = '5555'")
      .all() as { id: number; provider: string }[];
    for (const row of rows) {
      expect(row.accountId).toBe(accounts.find((account) => account.provider === row.provider)?.id);
    }
  });

  it("updates rather than duplicates when the provider syncs again", async () => {
    const syncRunId = createLegacySyncRun(1, null);
    const again = insertTransactions(1, [txn], "leumi", null as unknown as number, syncRunId);
    expect(again.added).toBe(0);
    expect(again.updated).toBe(1);
    const { getDb } = await import("@/server/db");
    expect(
      getDb()
        .prepare(
          "SELECT COUNT(*) AS n FROM transactions WHERE workspace_id = 1 AND account_number = '5555'",
        )
        .get(),
    ).toEqual({ n: 2 });
  });

  it("matches a legacy and an identity occurrence without inserting a third copy", async () => {
    const repeat = {
      ...txn,
      accountNumber: "6666",
      date: "2026-12-01",
      processedDate: "2026-12-01",
      originalAmount: -77,
      chargedAmount: -77,
      description: "Repeat purchase",
    };
    const first = insertTransactions(
      1,
      [repeat],
      "leumi",
      null as unknown as number,
      createLegacySyncRun(1, null),
    );
    expect(first.added).toBe(1);

    const file = insertFileImport(
      1,
      "6666",
      [
        { date: "2026-12-01", description: "Repeat purchase", amount: -77, seq: 0 },
        { date: "2026-12-01", description: "Repeat purchase", amount: -77, seq: 1 },
      ],
      "bank",
    );
    expect(file.added).toBe(1);

    const again = insertTransactions(
      1,
      [repeat, repeat],
      "leumi",
      null as unknown as number,
      createLegacySyncRun(1, null),
    );
    expect(again.added).toBe(0);
    expect(again.updated).toBe(2);

    const { getDb } = await import("@/server/db");
    expect(
      getDb()
        .prepare(
          "SELECT COUNT(*) AS n FROM transactions WHERE workspace_id = 1 AND account_number = '6666'",
        )
        .get(),
    ).toEqual({ n: 2 });
  });
});
