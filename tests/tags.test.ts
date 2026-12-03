import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { normalizeTag, ownerSummary, tagBreakdown, tagTotals, walletBalance } from "@/lib/tags";

describe("tags", () => {
  it("normalizes tags", () => {
    expect(normalizeTag("  טיול   לאילת ")).toBe("טיול לאילת");
    expect(normalizeTag("   ")).toBeNull();
    expect(normalizeTag("x".repeat(41))).toBeNull();
    expect(normalizeTag(3)).toBeNull();
  });

  const rows = [
    { tag: "אילת", amount: -800, date: "2026-07-02", category: "Lodging" },
    { tag: "אילת", amount: -200, date: "2026-07-01", category: "Restaurants" },
    { tag: "אילת", amount: 100, date: "2026-07-05", category: "Lodging" }, // refund
    { tag: "חתונה", amount: -5000, date: "2026-08-10", category: null },
  ];

  it("totals per tag with count and date range, biggest first", () => {
    expect(tagTotals(rows)).toEqual([
      { tag: "חתונה", total: 5000, count: 1, from: "2026-08-10", to: "2026-08-10" },
      { tag: "אילת", total: 900, count: 3, from: "2026-07-01", to: "2026-07-05" },
    ]);
  });

  it("breaks a tag down by category", () => {
    expect(tagBreakdown(rows, "אילת")).toEqual([
      { category: "Lodging", total: 700 },
      { category: "Restaurants", total: 200 },
    ]);
  });
});

describe("ownerSummary", () => {
  const members = ["a", "b"];
  const accounts = { "1111": "a", "2222": "b", "3333": "shared" };

  it("splits by owner and falls back to the account default", () => {
    const s = ownerSummary(
      [
        { amount: -100, owner: null, accountNumber: "1111" },
        { amount: -50, owner: "b", accountNumber: "1111" },
        { amount: -30, owner: null, accountNumber: "9999" },
      ],
      accounts,
      members,
    );
    expect(s.byOwner).toEqual({ a: 100, b: 50 });
    expect(s.unset).toBe(30);
    expect(s.settlements).toEqual([]);
  });

  it("settles shared spending 50/50 based on who paid", () => {
    const s = ownerSummary(
      [
        { amount: -300, owner: "shared", accountNumber: "1111" }, // a paid
        { amount: -100, owner: "shared", accountNumber: "2222" }, // b paid
        { amount: -60, owner: null, accountNumber: "3333" }, // joint account: nobody owes
      ],
      accounts,
      members,
    );
    expect(s.byOwner.shared).toBe(460);
    expect(s.settlements).toEqual([{ from: "b", to: "a", amount: 100 }]);
  });

  it("does not make children pay toward shared costs", () => {
    const s = ownerSummary(
      [{ amount: -300, owner: "shared", accountNumber: "1111" }],
      accounts,
      ["a", "b", "kid"],
      ["a", "b"],
    );
    expect(s.settlements).toEqual([{ from: "b", to: "a", amount: 150 }]);
  });

  it("ignores owners of removed members", () => {
    const s = ownerSummary([{ amount: -10, owner: "gone", accountNumber: "x" }], {}, members);
    expect(s.unset).toBe(10);
  });
});

describe("walletBalance", () => {
  it("withdrawals minus logged cash, floored at zero", () => {
    const w = walletBalance([
      { amount: -500, description: "משיכת מזומן כספומט", categoryName: null, provider: "hapoalim" },
      { amount: -200, description: "something", categoryName: "Cash & ATM", provider: "max" },
      { amount: -40, description: "שוק", categoryName: null, provider: "cash" },
      { amount: -90, description: "ATMOSPHERE BAR", categoryName: null, provider: "max" }, // not an ATM
    ]);
    expect(w).toEqual({ withdrawn: 700, logged: 40, balance: 660 });
    expect(
      walletBalance([{ amount: -40, description: "x", categoryName: null, provider: "cash" }])
        .balance,
    ).toBe(0);
  });
});

describe("tag rename and merge", () => {
  let db: ReturnType<typeof import("@/server/db/index").getDb>;
  let q: typeof import("@/server/db/queries/transactions");

  beforeAll(async () => {
    process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-tags-merge-"));
    db = (await import("@/server/db/index")).getDb();
    q = await import("@/server/db/queries/transactions");
    db.pragma("foreign_keys = OFF");
    const addTx = db.prepare(
      `INSERT INTO transactions (id, workspace_id, account_number, date, processed_date, original_amount, original_currency, charged_amount, description, type, status, provider, sync_run_id, dedup_hash, kind)
       VALUES (?, 1, '1', '2026-08-01', '2026-08-01', ?, 'ILS', ?, ?, 'normal', 'completed', 'manual', 1, ?, 'expense')`,
    );
    addTx.run(10, -400, -400, "Hotel", "tag-10");
    addTx.run(11, -600, -600, "Flight", "tag-11");
    addTx.run(20, -100, -100, "Coffee", "tag-20");
    addTx.run(21, -200, -200, "Dinner", "tag-21");
    addTx.run(22, -50, -50, "Shared", "tag-22");

    const addTag = db.prepare(
      "INSERT INTO transaction_tags (workspace_id, transaction_id, tag) VALUES (1, ?, ?)",
    );
    addTag.run(10, "holiday");
    addTag.run(11, "holiday");
    addTag.run(20, "a");
    addTag.run(21, "b");
    addTag.run(22, "a");
    addTag.run(22, "b");
  });

  it("renames a tag while preserving every transaction link and leaving no orphan", () => {
    q.renameTag(1, "holiday", "vacation");
    const rows = db
      .prepare(
        "SELECT transaction_id AS id, tag FROM transaction_tags WHERE workspace_id = 1 AND tag IN ('holiday', 'vacation') ORDER BY id",
      )
      .all() as { id: number; tag: string }[];
    expect(rows).toEqual([
      { id: 10, tag: "vacation" },
      { id: 11, tag: "vacation" },
    ]);
    expect(tagTotals(q.getTagRows(1)).find((t) => t.tag === "holiday")).toBeUndefined();
    expect(tagTotals(q.getTagRows(1)).find((t) => t.tag === "vacation")).toMatchObject({
      count: 2,
      total: 1000,
    });
  });

  it("merges two tags so the count is the union without duplicates or orphans", () => {
    q.renameTag(1, "a", "b");
    const rows = db
      .prepare(
        "SELECT transaction_id AS id, tag FROM transaction_tags WHERE workspace_id = 1 AND tag IN ('a', 'b') ORDER BY id",
      )
      .all() as { id: number; tag: string }[];
    expect(rows).toEqual([
      { id: 20, tag: "b" },
      { id: 21, tag: "b" },
      { id: 22, tag: "b" },
    ]);
    const totals = tagTotals(q.getTagRows(1));
    expect(totals.find((t) => t.tag === "a")).toBeUndefined();
    expect(totals.find((t) => t.tag === "b")).toMatchObject({ count: 3, total: 350 });
  });
});
