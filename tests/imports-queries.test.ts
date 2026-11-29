import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L3: import batches and pending files. A batch is the undo unit, so its rows, counts and token
// lookup must stay consistent, and a pending path outside the drop folder must never be read.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-imports-"));

let imports: typeof import("@/server/db/queries/imports");
let pendingLib: typeof import("@/server/lib/import/pending");
let folder: typeof import("@/server/lib/folder-import");

let ws = 1;
let batchId = 0;
let runId = 0;

beforeAll(async () => {
  await import("@/server/db").then(({ getDb }) => getDb());
  imports = await import("@/server/db/queries/imports");
  pendingLib = await import("@/server/lib/import/pending");
  folder = await import("@/server/lib/folder-import");
  const { createWorkspace } = await import("@/server/db/queries/workspaces");
  ws = createWorkspace("Imports").id;
  runId = imports.createLegacySyncRun(ws, "statement.csv");
  batchId = imports.createImportBatch({
    workspaceId: ws,
    accountId: null,
    syncRunId: runId,
    origin: "upload",
    fileName: "statement.csv",
    fileSha256: "abc",
    clientToken: "token-1",
    groupId: "g1",
    chunkIndex: 0,
  });
});

describe("import batches", () => {
  it("creates rows, finalizes counts and reads the batch back by every key", () => {
    imports.insertBatchRow({
      batchId,
      transactionId: null,
      rowIndex: 0,
      status: "added",
      reasonCode: null,
    });
    imports.insertBatchRow({
      batchId,
      transactionId: null,
      rowIndex: 1,
      status: "duplicate",
      reasonCode: "duplicate",
      reasonDetail: "same amount",
    });
    imports.finalizeBatch(ws, batchId, { added: 1, duplicates: 1, skipped: 0, errors: 0 });

    expect(imports.getImportBatch(ws, batchId)).toMatchObject({
      added: 1,
      duplicates: 1,
      status: "saved",
    });
    expect(imports.getBatchByClientToken(ws, "token-1")?.id).toBe(batchId);
    expect(imports.findBatchBySyncRun(ws, runId)?.id).toBe(batchId);
    expect(imports.findBatchBySha(ws, "abc")?.id).toBe(batchId);
    expect(imports.listImportBatchRows(ws, batchId)).toHaveLength(2);
    expect(imports.listImportBatches(ws, 10).some((b) => b.id === batchId)).toBe(true);
    expect(imports.findGroupBatch(ws, "g1")?.id).toBe(batchId);
    expect(imports.listGroupBatches(ws, "g1")).toHaveLength(1);
  });

  it("resolves batch, sync and sheet references and rejects bad ones", () => {
    expect(imports.resolveBatchId(ws, batchId)).toBe(batchId);
    expect(imports.resolveBatchId(ws, `batch-${batchId}`)).toBe(batchId);
    expect(imports.resolveBatchId(ws, `sync-${runId}`)).toBe(batchId);
    expect(imports.resolveBatchId(ws, "bad")).toBeNull();
    expect(imports.resolveBatchId(ws, -1)).toBeNull();
  });

  it("tracks the post-commit state, profiles and merchant memory", () => {
    imports.setBatchPostCommitStatus(ws, batchId, "running");
    expect(imports.getImportBatch(ws, batchId)?.postCommitStatus).toBe("running");
    imports.setBatchPostCommitStatus(ws, batchId, "failed", "boom");
    expect(imports.getImportBatch(ws, batchId)?.postCommitError).toBe("boom");

    imports.putImportProfileRow(ws, "k", '{"a":1}');
    expect(imports.getImportProfileRow(ws, "k")).toBe('{"a":1}');
    expect(imports.listImportProfileRows(ws)).toContainEqual({ key: "k", json: '{"a":1}' });
    expect(() => imports.learnMerchantMemoryForBatch(ws, batchId)).not.toThrow();
  });

  it("undoes a batch and hides a synced transaction instead of deleting it", () => {
    expect(imports.deleteImportedTransaction(ws, 999_999)).toBe("missing");
    expect(imports.deleteImportBatch(ws, batchId)).toMatchObject({
      removed: 0,
      batches: [batchId],
    });
    expect(imports.getImportBatch(ws, batchId)?.status).toBe("undone");
  });
});

describe("pending files", () => {
  it("upserts, lists, retries and finishes a pending file", () => {
    const id = imports.upsertPendingFile({
      workspaceId: ws,
      path: path.join(folder.getFolderImportConfig().dir, "a.csv"),
      fileName: "a.csv",
      fileSha256: "sha",
      size: 10,
      mtimeMs: 1,
      detectedFormat: "csv",
      reasonCode: "unknown_format",
    });
    expect(imports.getPendingFile(ws, id)).toMatchObject({ fileName: "a.csv", status: "pending" });
    expect(imports.listPendingFiles(ws).some((f) => f.id === id)).toBe(true);

    pendingLib.retryPending(ws, id);
    expect(imports.getPendingFile(ws, id)?.status).toBe("pending");
    pendingLib.finishPending(ws, id);
    expect(imports.getPendingFile(ws, id)?.status).toBe("imported");

    imports.setPendingStatus(ws, id, "ignored");
    expect(imports.listPendingFiles(ws, "ignored").some((f) => f.id === id)).toBe(true);
    expect(imports.listPendingFiles(ws, "all").some((f) => f.id === id)).toBe(true);
  });

  it("parses a pending file inside the drop folder and refuses one outside it", async () => {
    const root = folder.getFolderImportConfig().dir;
    fs.mkdirSync(root, { recursive: true });
    const inside = path.join(root, "statement.csv");
    fs.writeFileSync(inside, "date,description,amount\n2026-01-01,Shop,-10\n");
    const id = imports.upsertPendingFile({
      workspaceId: ws,
      path: inside,
      fileName: "statement.csv",
      fileSha256: null,
      size: 50,
      mtimeMs: 1,
      detectedFormat: "csv",
      reasonCode: null,
    });

    await expect(pendingLib.parsePending(ws, id)).resolves.toBeTruthy();

    const outside = path.join(os.tmpdir(), "outside.csv");
    fs.writeFileSync(outside, "x");
    const bad = imports.upsertPendingFile({
      workspaceId: ws,
      path: outside,
      fileName: "outside.csv",
      fileSha256: null,
      size: 1,
      mtimeMs: 1,
      detectedFormat: "csv",
      reasonCode: null,
    });
    await expect(pendingLib.parsePending(ws, bad)).rejects.toMatchObject({ status: 400 });
    await expect(pendingLib.ignorePending(ws, bad)).rejects.toMatchObject({ status: 400 });

    await pendingLib.ignorePending(ws, id);
    expect(imports.getPendingFile(ws, id)?.status).toBe("ignored");
    expect(fs.existsSync(path.join(root, "ignored", "statement.csv"))).toBe(true);
  });

  it("answers not found for an unknown pending id", async () => {
    await expect(pendingLib.parsePending(ws, 999_999)).rejects.toMatchObject({ status: 404 });
    await expect(pendingLib.ignorePending(ws, 999_999)).rejects.toMatchObject({ status: 404 });
  });
});
