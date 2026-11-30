import "server-only";

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../db/index";
import { dataDir } from "../lib/data-dir";
import type {
  DocumentExtraction,
  DocumentKind,
  DocumentStatus,
  InboxDetail,
  InboxDocument,
} from "@/lib/documents";

export type { DocumentKind, DocumentStatus, InboxDocument } from "@/lib/documents";

interface Row {
  id: number;
  file_name: string;
  original_name: string;
  mime: string;
  size: number;
  kind: DocumentKind;
  status: DocumentStatus;
  confidence: number | null;
  error: string | null;
  created_at: string;
  consent: number;
  used_ai: number;
}

const COLUMNS = `id, file_name, original_name, mime, size, kind, status, confidence, error, created_at, consent, used_ai`;

const rowOf = (row: Row): InboxDocument => ({
  id: row.id,
  fileName: row.file_name,
  originalName: row.original_name,
  mime: row.mime,
  size: row.size,
  kind: row.kind,
  status: row.status,
  confidence: row.confidence,
  error: row.error,
  createdAt: row.created_at,
  consent: !!row.consent,
  usedAi: !!row.used_ai,
});

export function listInbox(
  workspaceId: number,
  options: { limit?: number; status?: DocumentStatus } = {},
): InboxDocument[] {
  const limit = Math.min(500, Math.max(1, options.limit ?? 100));
  const db = getDb();
  if (options.status) {
    return (
      db
        .prepare(
          `SELECT ${COLUMNS} FROM document_inbox WHERE workspace_id = ? AND status = ?
           ORDER BY created_at DESC, id DESC LIMIT ?`,
        )
        .all(workspaceId, options.status, limit) as Row[]
    ).map(rowOf);
  }
  return (
    db
      .prepare(
        `SELECT ${COLUMNS} FROM document_inbox WHERE workspace_id = ?
         ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(workspaceId, limit) as Row[]
  ).map(rowOf);
}

export function countPendingInbox(workspaceId: number): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM document_inbox
       WHERE workspace_id = ? AND status IN ('pending', 'extracting', 'needs_review')`,
    )
    .get(workspaceId) as { n: number };
  return row.n;
}

export function inboxFilePath(workspaceId: number, fileName: string): string {
  const dir = path.resolve(dataDir(), "inbox", String(workspaceId));
  const file = path.resolve(dir, fileName);
  if (!file.startsWith(dir + path.sep)) throw new Error("invalid inbox path");
  return file;
}

export function findInboxBySha(workspaceId: number, sha256: string): InboxDocument | null {
  const row = getDb()
    .prepare(`SELECT ${COLUMNS} FROM document_inbox WHERE workspace_id = ? AND sha256 = ?`)
    .get(workspaceId, sha256) as Row | undefined;
  return row ? rowOf(row) : null;
}

export interface CreateInboxInput {
  originalName: string;
  mime: string;
  buffer: Buffer;
  kind: DocumentKind;
}

export interface CreateInboxResult {
  document: InboxDocument;
  duplicate: boolean;
}

const safeName = (name: string): string => {
  const base = path
    .basename(name)
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .slice(0, 120);
  return base || "document";
};

export function createInbox(workspaceId: number, input: CreateInboxInput): CreateInboxResult {
  const db = getDb();
  const sha256 = createHash("sha256").update(input.buffer).digest("hex");
  const existing = db
    .prepare(`SELECT ${COLUMNS} FROM document_inbox WHERE workspace_id = ? AND sha256 = ?`)
    .get(workspaceId, sha256) as Row | undefined;
  if (existing) return { document: rowOf(existing), duplicate: true };

  const fileName = `${sha256.slice(0, 16)}-${safeName(input.originalName)}`;
  const fullPath = inboxFilePath(workspaceId, fileName);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  if (!existsSync(fullPath)) writeFileSync(fullPath, input.buffer, { flag: "wx" });

  const result = db
    .prepare(
      `INSERT INTO document_inbox
         (workspace_id, file_name, original_name, mime, size, sha256, kind, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    )
    .run(
      workspaceId,
      fileName,
      input.originalName.slice(0, 240),
      input.mime.slice(0, 120),
      input.buffer.length,
      sha256,
      input.kind,
    );
  const doc = db
    .prepare(`SELECT ${COLUMNS} FROM document_inbox WHERE id = ?`)
    .get(Number(result.lastInsertRowid)) as Row;
  return { document: rowOf(doc), duplicate: false };
}

export function getInboxDetail(workspaceId: number, id: number): InboxDetail | null {
  const row = getDb()
    .prepare(
      `SELECT ${COLUMNS}, extraction_json, result_json FROM document_inbox
       WHERE workspace_id = ? AND id = ?`,
    )
    .get(workspaceId, id) as
    (Row & { extraction_json: string | null; result_json: string | null }) | undefined;
  if (!row) return null;
  return {
    ...rowOf(row),
    extraction: parseJson<DocumentExtraction>(row.extraction_json),
    result: parseJson<Record<string, unknown>>(row.result_json),
  };
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function readInboxFile(workspaceId: number, doc: InboxDocument): Buffer | null {
  try {
    const file = inboxFilePath(workspaceId, doc.fileName);
    return existsSync(file) ? readFileSync(file) : null;
  } catch {
    return null;
  }
}

export interface ExtractionUpdate {
  status: DocumentStatus;
  kind?: DocumentKind;
  confidence?: number | null;
  extraction?: DocumentExtraction | null;
  error?: string | null;
  consent?: boolean;
  usedAi?: boolean;
}

export function saveExtraction(workspaceId: number, id: number, update: ExtractionUpdate): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE document_inbox SET status = ?, kind = COALESCE(?, kind), confidence = ?,
           extraction_json = ?, error = ?, consent = COALESCE(?, consent),
           used_ai = COALESCE(?, used_ai), reviewed_at = CASE WHEN ? = 'needs_review' THEN datetime('now') ELSE reviewed_at END
         WHERE workspace_id = ? AND id = ?`,
      )
      .run(
        update.status,
        update.kind ?? null,
        update.confidence ?? null,
        update.extraction ? JSON.stringify(update.extraction) : null,
        update.error ?? null,
        update.consent == null ? null : update.consent ? 1 : 0,
        update.usedAi == null ? null : update.usedAi ? 1 : 0,
        update.status,
        workspaceId,
        id,
      ).changes > 0
  );
}

export function setInboxKind(workspaceId: number, id: number, kind: DocumentKind): boolean {
  return (
    getDb()
      .prepare("UPDATE document_inbox SET kind = ? WHERE workspace_id = ? AND id = ?")
      .run(kind, workspaceId, id).changes > 0
  );
}

export function markInboxApplied(
  workspaceId: number,
  id: number,
  result: Record<string, unknown>,
): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE document_inbox SET status = 'approved', result_json = ?, applied_at = datetime('now'),
           reviewed_at = COALESCE(reviewed_at, datetime('now')), error = NULL
         WHERE workspace_id = ? AND id = ? AND status != 'approved'`,
      )
      .run(JSON.stringify(result), workspaceId, id).changes > 0
  );
}

/** Return an approved proposal to review after its records were undone. */
export function reopenInbox(workspaceId: number, id: number): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE document_inbox SET status = 'needs_review', result_json = NULL, applied_at = NULL
         WHERE workspace_id = ? AND id = ? AND status = 'approved'`,
      )
      .run(workspaceId, id).changes > 0
  );
}

export function markInboxRejected(workspaceId: number, id: number): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE document_inbox SET status = 'rejected', reviewed_at = datetime('now')
         WHERE workspace_id = ? AND id = ? AND status IN ('pending', 'extracting', 'needs_review', 'failed')`,
      )
      .run(workspaceId, id).changes > 0
  );
}

export function markInboxFailed(workspaceId: number, id: number, error: string): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE document_inbox SET status = 'failed', error = ?, reviewed_at = datetime('now')
         WHERE workspace_id = ? AND id = ?`,
      )
      .run(error.slice(0, 300), workspaceId, id).changes > 0
  );
}

export function deleteInbox(workspaceId: number, id: number): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT file_name, status FROM document_inbox WHERE workspace_id = ? AND id = ?")
    .get(workspaceId, id) as { file_name: string; status: DocumentStatus } | undefined;
  if (!row || row.status === "approved") return false;
  rmSync(inboxFilePath(workspaceId, row.file_name), { force: true });
  return (
    db.prepare("DELETE FROM document_inbox WHERE workspace_id = ? AND id = ?").run(workspaceId, id)
      .changes > 0
  );
}
