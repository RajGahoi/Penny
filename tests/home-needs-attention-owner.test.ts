import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

let db: ReturnType<typeof import("@/server/db/index").getDb>;
let home: typeof import("@/server/db/queries/home");
let runWithOwner: typeof import("@/server/lib/owner-scope").runWithOwner;
let workspaceId: number;
let syncRunId: number;

function addTransaction(opts: {
  owner: string | null;
  account: string;
  description: string;
  needsReview?: number;
  aiConfidence?: number | null;
  categorySource?: string | null;
  sequence: number;
}) {
  db.prepare(
    `INSERT INTO transactions
       (workspace_id, account_number, date, processed_date, original_amount, original_currency,
        charged_amount, charged_currency, description, type, status, provider, sync_run_id,
        dedup_hash, dedup_sequence, kind, owner, needs_review, ai_confidence, category_source)
     VALUES (?, ?, '2026-05-10', '2026-05-10', -100, 'ILS', -100, 'ILS', ?, 'normal', 'completed',
       'manual', ?, ?, ?, 'expense', ?, ?, ?, ?)`,
  ).run(
    workspaceId,
    opts.account,
    opts.description,
    syncRunId,
    `owner-test-${opts.sequence}`,
    opts.sequence,
    opts.owner,
    opts.needsReview ?? 0,
    opts.aiConfidence ?? null,
    opts.categorySource ?? null,
  );
}

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-home-owner-"));
  db = (await import("@/server/db/index")).getDb();
  home = await import("@/server/db/queries/home");
  ({ runWithOwner } = await import("@/server/lib/owner-scope"));

  db.prepare("DELETE FROM transaction_allocations").run();
  db.prepare("DELETE FROM transactions").run();
  workspaceId = (db.prepare("SELECT id FROM workspaces LIMIT 1").get() as { id: number }).id;
  syncRunId = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'manual', datetime('now'), 'completed', '2026-05-01')",
      )
      .run(workspaceId).lastInsertRowid,
  );

  addTransaction({ owner: "alice", account: "A1", description: "Alice food", sequence: 1 });
  addTransaction({ owner: "bob", account: "B1", description: "Bob food", sequence: 2 });
  addTransaction({ owner: null, account: "A1", description: "Shared fallback", sequence: 3 });
  addTransaction({ owner: "bob", account: "B1", description: "Bob food 2", sequence: 4 });
  addTransaction({
    owner: "alice",
    account: "A1",
    description: "Alice flagged",
    needsReview: 1,
    sequence: 5,
  });
  addTransaction({
    owner: "bob",
    account: "B1",
    description: "Bob AI",
    aiConfidence: 2,
    categorySource: "ai",
    sequence: 6,
  });
});

describe("home needs-attention counts honour the owner scope", () => {
  it("counts the whole workspace without a scope", () => {
    expect(home.getNeedsAttentionCounts(workspaceId)).toEqual({
      uncategorized: 6,
      lowConfidence: 1,
      flagged: 1,
    });
  });

  it("counts only the selected member when scoped", () => {
    const counts = runWithOwner({ id: "alice", accounts: [] }, () =>
      home.getNeedsAttentionCounts(workspaceId),
    );
    expect(counts).toEqual({ uncategorized: 2, lowConfidence: 0, flagged: 1 });
  });

  it("includes shared rows that fall back to one of the member's accounts", () => {
    const counts = runWithOwner({ id: "carol", accounts: ["A1"] }, () =>
      home.getNeedsAttentionCounts(workspaceId),
    );
    expect(counts.uncategorized).toBe(1);
  });

  it("does not leak another member's rows", () => {
    const counts = runWithOwner({ id: "alice", accounts: [] }, () =>
      home.getNeedsAttentionCounts(workspaceId),
    );
    expect(counts.uncategorized).toBe(2);
    expect(counts.lowConfidence).toBe(0);
  });
});
