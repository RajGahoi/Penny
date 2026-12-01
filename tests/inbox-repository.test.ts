import { beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let repo: typeof import("@/server/documents/repository");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-inbox-"));
  repo = await import("@/server/documents/repository");
});

describe("document inbox repository", () => {
  it("stores a document, detects a duplicate and removes it", () => {
    const input = {
      originalName: "statement.csv",
      mime: "text/csv",
      buffer: Buffer.from("date,description,amount\n2026-11-01,Shop,10\n"),
      kind: "statement" as const,
    };
    const first = repo.createInbox(1, input);
    expect(first.duplicate).toBe(false);
    expect(first.document.status).toBe("pending");
    expect(first.document.kind).toBe("statement");

    const second = repo.createInbox(1, input);
    expect(second.duplicate).toBe(true);
    expect(second.document.id).toBe(first.document.id);

    expect(repo.listInbox(1).some((doc) => doc.id === first.document.id)).toBe(true);
    expect(repo.deleteInbox(1, first.document.id)).toBe(true);
    expect(repo.listInbox(1).some((doc) => doc.id === first.document.id)).toBe(false);
  });

  it("counts, finds by hash, changes kind and fails safely", () => {
    const buffer = Buffer.from("date,description,amount\n2026-11-03,Shop,5\n");
    const created = repo.createInbox(1, {
      originalName: "b.csv",
      mime: "text/csv",
      buffer,
      kind: "statement",
    });
    const sha = createHash("sha256").update(buffer).digest("hex");
    expect(repo.findInboxBySha(1, sha)?.id).toBe(created.document.id);
    expect(repo.countPendingInbox(1)).toBeGreaterThan(0);
    expect(repo.setInboxKind(1, created.document.id, "receipt")).toBe(true);
    expect(repo.getInboxDetail(1, created.document.id)?.kind).toBe("receipt");
    expect(repo.markInboxFailed(1, created.document.id, "boom")).toBe(true);
    expect(repo.getInboxDetail(1, created.document.id)?.status).toBe("failed");
    expect(() => repo.inboxFilePath(1, "../escape")).toThrow();
  });
});
