import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DocumentExtraction } from "@/lib/documents";

let repo: typeof import("@/server/documents/repository");
let bot: typeof import("@/server/bot/inbox");

const base = (kind: DocumentExtraction["kind"]): DocumentExtraction => ({
  kind,
  confidence: 0.9,
  evidence: [{ label: "file", quote: "x" }],
  fields: {},
  warnings: [],
  needsConsent: false,
  usedAI: false,
  manual: false,
});

const create = (kind: DocumentExtraction["kind"], extraction: DocumentExtraction) => {
  const created = repo.createInbox(1, {
    originalName: `${kind}.csv`,
    mime: "text/csv",
    buffer: Buffer.from(`date,description,amount\n2026-11-01,Shop,-10\n${Math.random()}`),
    kind,
  });
  repo.saveExtraction(1, created.document.id, {
    status: "needs_review",
    kind,
    confidence: 0.9,
    extraction,
  });
  return created.document.id;
};

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-inbox-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  repo = await import("@/server/documents/repository");
  bot = await import("@/server/bot/inbox");
});

describe("Telegram inbox callbacks", () => {
  it("edits, rejects, re-extracts and approves", async () => {
    const statement = create("statement", {
      ...base("statement"),
      transactions: [
        { date: "2026-11-01", description: "Shop", amount: 10, kind: "expense", confidence: 0.9 },
      ],
    });
    expect((await bot.inboxCallback(1, `d1:e:${statement}`))?.text).toContain("statement.csv");
    expect((await bot.inboxCallback(1, `d1:x:${statement}`))?.text).toContain("statement.csv");
    expect((await bot.inboxCallback(1, `d1:r:${statement}`))?.text).toContain("נדחה");
    expect(repo.getInboxDetail(1, statement)?.status).toBe("rejected");

    const receipt = create("receipt", {
      ...base("receipt"),
      receipt: { merchant: "Cafe", date: "2026-11-02", amount: 22, transactionId: null },
    });
    const approved = await bot.inboxCallback(1, `d1:a:${receipt}`);
    expect(approved?.text).toContain("אושר");
    expect(repo.getInboxDetail(1, receipt)?.status).toBe("approved");
  });

  it("answers expired and unknown buttons calmly", async () => {
    expect(await bot.inboxCallback(1, "other:1")).toBeNull();
    expect((await bot.inboxCallback(1, "d1:a:0"))?.text).toContain("פג תוקף");
  });
});
