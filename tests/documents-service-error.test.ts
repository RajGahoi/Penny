import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const extract = vi.hoisted(() => ({
  impl: async (): Promise<unknown> => {
    throw new Error("boom");
  },
}));
vi.mock("@/server/documents/extract", () => ({ extractDocument: () => extract.impl() }));

let repo: typeof import("@/server/documents/repository");
let service: typeof import("@/server/documents/service");
let db: typeof import("@/server/db");
let manual: typeof import("@/server/db/queries/manual-transactions");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-doc-error-"));
  db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  repo = await import("@/server/documents/repository");
  service = await import("@/server/documents/service");
  manual = await import("@/server/db/queries/manual-transactions");
});

describe("document service failure", () => {
  it("marks a failed extraction without throwing", async () => {
    extract.impl = async () => {
      throw new Error("boom");
    };
    const created = repo.createInbox(1, {
      originalName: "bad.csv",
      mime: "text/csv",
      buffer: Buffer.from(`bad-${Math.random()}`),
      kind: "statement",
    });
    const result = await service.processInboxDocument(1, created.document.id);
    expect(result?.document.status).toBe("failed");
    expect(result?.document.error).toBe("extraction_failed");
  });

  it("proposes a matching expense for a receipt", async () => {
    const transactionId = manual.createManualTransaction(
      db.getDb(),
      1,
      {
        kind: "expense",
        amount: 42,
        date: "2026-11-03",
        description: "Supermarket",
        account: "cash",
      },
      [],
    );
    extract.impl = async () => ({
      kind: "receipt",
      confidence: 0.8,
      evidence: [],
      fields: {},
      receipt: { merchant: "Supermarket", date: "2026-11-03", amount: 42, transactionId: null },
      warnings: [],
      needsConsent: false,
      usedAI: false,
      manual: false,
    });
    const created = repo.createInbox(1, {
      originalName: "receipt.csv",
      mime: "text/csv",
      buffer: Buffer.from(`receipt-${Math.random()}`),
      kind: "receipt",
    });
    const result = await service.processInboxDocument(1, created.document.id);
    expect(result?.extraction?.receipt?.transactionId).toBe(transactionId);
    expect(result?.extraction?.warnings).toContain("receipt_match_proposed");
  });
});
