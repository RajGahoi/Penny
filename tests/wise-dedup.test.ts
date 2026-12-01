import { describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { createSyncRun } from "@/server/db/queries/sync-runs";
import { saveSyncTransactions, withoutKnownIdentifiers } from "@/server/db/queries/transactions";

// The same Wise movement can arrive from the activity feed and from a statement file, described
// differently. withoutKnownIdentifiers keeps the stored copy, but must still pass a re-sync of
// that same row, whichever hash form (legacy or account-identity) it was stored under.

function wiseCredential(): number {
  return Number(
    getDb()
      .prepare(
        `INSERT INTO bank_credentials (workspace_id, provider, label, credentials_encrypted, iv, auth_tag)
         VALUES (1, 'wise', ?, X'00', X'00', X'00')`,
      )
      .run(`Wise ${Math.random()}`).lastInsertRowid,
  );
}

const feedRow = (identifier: string, status: "pending" | "completed" = "pending") => ({
  accountNumber: "EUR",
  date: "2026-01-05T08:00:00.000Z",
  processedDate: "2026-01-05T08:00:00.000Z",
  originalAmount: -5,
  originalCurrency: "EUR",
  chargedAmount: -20,
  chargedCurrency: "ILS",
  description: "Coffee",
  type: "normal" as const,
  status,
  identifier,
});

describe("withoutKnownIdentifiers", () => {
  it("keeps a re-synced row stored under the account-identity hash", () => {
    const credentialId = wiseCredential();
    const id = `CARD_TRANSACTION-${Date.now()}-a`;
    const run = createSyncRun(1, "wise", credentialId, "2026-01-01");
    saveSyncTransactions(1, [feedRow(id)], "wise", credentialId, run, ["EUR"]);

    const again = withoutKnownIdentifiers(1, credentialId, "wise", [feedRow(id)]);
    expect(again).toHaveLength(1);
  });

  it("drops the same movement described differently by another source", () => {
    const credentialId = wiseCredential();
    const id = `CARD_TRANSACTION-${Date.now()}-b`;
    const run = createSyncRun(1, "wise", credentialId, "2026-01-01");
    saveSyncTransactions(1, [feedRow(id, "completed")], "wise", credentialId, run, ["EUR"]);

    const fromFile = { ...feedRow(id, "completed"), date: "2026-01-05", description: "Cafe" };
    expect(withoutKnownIdentifiers(1, credentialId, "wise", [fromFile])).toEqual([]);
  });

  it("passes rows whose identifier is new", () => {
    const credentialId = wiseCredential();
    const row = feedRow(`CARD_TRANSACTION-${Date.now()}-c`);
    expect(withoutKnownIdentifiers(1, credentialId, "wise", [row])).toEqual([row]);
  });
});
