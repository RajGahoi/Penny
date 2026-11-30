import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let repo: typeof import("@/server/documents/repository");
let service: typeof import("@/server/documents/service");
let match: typeof import("@/server/documents/match");
let classify: typeof import("@/server/documents/classify");
let manual: typeof import("@/server/db/queries/manual-transactions");
let db: typeof import("@/server/db");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-doc-"));
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  db = await import("@/server/db");
  repo = await import("@/server/documents/repository");
  service = await import("@/server/documents/service");
  match = await import("@/server/documents/match");
  classify = await import("@/server/documents/classify");
  manual = await import("@/server/db/queries/manual-transactions");
});

describe("document service", () => {
  it("classifies bytes and extracts a stored CSV", async () => {
    const enc = (value: string) => new TextEncoder().encode(value);
    const bytes = enc("date,description,amount\n2026-11-01,Shop,-10\n2026-11-02,Salary,100\n");
    expect(classify.classifyBytes("account.csv", "text/csv", bytes)).toBe("statement");
    expect(classify.classifyBytes("notes.txt", "text/plain", enc("hello"))).toBe("statement");
    expect(classify.classifyBytes("pension.pdf", "application/pdf", enc("%PDF-1.4"))).toBe(
      "pension_report",
    );
    expect(classify.classifyBytes("policy.pdf", "application/pdf", enc("%PDF-1.4"))).toBe(
      "insurance_policy",
    );
    expect(classify.classifyBytes("106.pdf", "application/pdf", enc("%PDF-1.4"))).toBe("tax_form");
    expect(classify.classifyBytes("receipt.pdf", "application/pdf", enc("%PDF-1.4"))).toBe(
      "receipt",
    );
    expect(classify.classifyBytes("photo.jpg", "image/jpeg", enc("x"))).toBe("receipt");
    const created = repo.createInbox(1, {
      originalName: "account.csv",
      mime: "text/csv",
      buffer: Buffer.from(bytes),
      kind: "statement",
    });
    const result = await service.processInboxDocument(1, created.document.id);
    expect(result?.extraction?.transactions).toHaveLength(2);
    expect(repo.getInboxDetail(1, created.document.id)?.status).toBe("needs_review");
    repo.markInboxApplied(1, created.document.id, { added: 1 });
    const again = await service.processInboxDocument(1, created.document.id);
    expect(again?.document.status).toBe("approved");
  });

  it("marks a missing file as failed instead of throwing", async () => {
    const created = repo.createInbox(1, {
      originalName: "gone.csv",
      mime: "text/csv",
      buffer: Buffer.from("gone-" + Math.random()),
      kind: "statement",
    });
    fs.rmSync(repo.inboxFilePath(1, created.document.fileName), { force: true });
    const result = await service.processInboxDocument(1, created.document.id);
    expect(result?.document.status).toBe("failed");
  });

  it("proposes a matching expense for a receipt", () => {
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
    const candidate = match.matchReceipt(1, {
      merchant: "Supermarket",
      date: "2026-11-04",
      amount: 42,
    });
    expect(candidate?.transactionId).toBe(transactionId);
    expect(
      match.matchReceipt(1, { merchant: "Other", date: "2026-11-04", amount: 900 }),
    ).toBeNull();
  });
});
