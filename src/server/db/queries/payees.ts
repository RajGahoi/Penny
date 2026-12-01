import "server-only";

import { getDb } from "@/server/db";

/** A payee is the person or business behind a merchant key; the key stays the learning layer. */
export interface Payee {
  id: number;
  name: string;
  defaultCategoryId: number | null;
  defaultKind: "expense" | "income" | "transfer" | null;
  createdAt: string;
}

const COLUMNS = `id, name, default_category_id AS defaultCategoryId,
  default_kind AS defaultKind, created_at AS createdAt`;

export function listPayees(workspaceId: number): Payee[] {
  return getDb()
    .prepare(`SELECT ${COLUMNS} FROM payees WHERE workspace_id = ? ORDER BY name COLLATE NOCASE`)
    .all(workspaceId) as Payee[];
}

function getPayee(workspaceId: number, id: number): Payee | null {
  return (
    (getDb()
      .prepare(`SELECT ${COLUMNS} FROM payees WHERE workspace_id = ? AND id = ?`)
      .get(workspaceId, id) as Payee | undefined) ?? null
  );
}

export function createPayee(
  workspaceId: number,
  name: string,
  options: { defaultCategoryId?: number | null; defaultKind?: Payee["defaultKind"] } = {},
): Payee {
  const clean = name.trim();
  if (!clean) throw new Error("payee name is required");
  const db = getDb();
  db.prepare(
    `INSERT INTO payees (workspace_id, name, default_category_id, default_kind)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(workspace_id, name) DO UPDATE SET
       default_category_id = COALESCE(excluded.default_category_id, payees.default_category_id),
       default_kind = COALESCE(excluded.default_kind, payees.default_kind),
       updated_at = datetime('now')`,
  ).run(workspaceId, clean, options.defaultCategoryId ?? null, options.defaultKind ?? null);
  return getDb()
    .prepare(`SELECT ${COLUMNS} FROM payees WHERE workspace_id = ? AND name = ?`)
    .get(workspaceId, clean) as Payee;
}

export function addPayeeAlias(
  workspaceId: number,
  payeeId: number,
  rawPattern: string,
  sourceKey?: string | null,
): boolean {
  const pattern = rawPattern.trim();
  if (!pattern) return false;
  const exists = getDb()
    .prepare("SELECT 1 FROM payees WHERE workspace_id = ? AND id = ?")
    .get(workspaceId, payeeId);
  if (!exists) return false;
  return (
    getDb()
      .prepare(
        `INSERT OR IGNORE INTO payee_aliases (workspace_id, payee_id, source_key, raw_pattern)
         VALUES (?, ?, ?, ?)`,
      )
      .run(workspaceId, payeeId, sourceKey ?? null, pattern).changes > 0
  );
}

export function assignPayee(
  workspaceId: number,
  transactionId: number,
  payeeId: number | null,
): boolean {
  return (
    getDb()
      .prepare(
        "UPDATE transactions SET payee_id = ?, updated_at = datetime('now') WHERE workspace_id = ? AND id = ?",
      )
      .run(payeeId, workspaceId, transactionId).changes > 0
  );
}

export interface PayeeMergePreview {
  source: Payee;
  target: Payee;
  aliases: string[];
  transactions: number;
}

export function previewPayeeMerge(
  workspaceId: number,
  sourceId: number,
  targetId: number,
): PayeeMergePreview | null {
  if (sourceId === targetId) return null;
  const source = getPayee(workspaceId, sourceId);
  const target = getPayee(workspaceId, targetId);
  if (!source || !target) return null;
  const aliases = (
    getDb()
      .prepare(
        "SELECT raw_pattern AS raw FROM payee_aliases WHERE workspace_id = ? AND payee_id = ?",
      )
      .all(workspaceId, sourceId) as { raw: string }[]
  ).map((row) => row.raw);
  const { count } = getDb()
    .prepare("SELECT COUNT(*) AS count FROM transactions WHERE workspace_id = ? AND payee_id = ?")
    .get(workspaceId, sourceId) as { count: number };
  return { source, target, aliases, transactions: count };
}

/**
 * Merge source into target: aliases and transactions move, the history stays untouched. Returns
 * the moved alias/transaction ids so the caller can show what changed (and a future undo can use it).
 */
export function mergePayees(
  workspaceId: number,
  sourceId: number,
  targetId: number,
): { aliases: number; transactions: number } | null {
  if (sourceId === targetId) return null;
  const preview = previewPayeeMerge(workspaceId, sourceId, targetId);
  if (!preview) return null;
  const db = getDb();
  return db.transaction(() => {
    const aliases = db
      .prepare(
        `INSERT OR IGNORE INTO payee_aliases (workspace_id, payee_id, source_key, raw_pattern)
         SELECT workspace_id, ?, source_key, raw_pattern FROM payee_aliases
         WHERE workspace_id = ? AND payee_id = ?`,
      )
      .run(targetId, workspaceId, sourceId).changes;
    const transactions = db
      .prepare("UPDATE transactions SET payee_id = ? WHERE workspace_id = ? AND payee_id = ?")
      .run(targetId, workspaceId, sourceId).changes;
    db.prepare("DELETE FROM payee_aliases WHERE workspace_id = ? AND payee_id = ?").run(
      workspaceId,
      sourceId,
    );
    db.prepare("DELETE FROM payees WHERE workspace_id = ? AND id = ?").run(workspaceId, sourceId);
    return { aliases, transactions };
  })();
}

/**
 * Lazy backfill: one payee per distinct merchant key, assigned only to rows that still have none.
 * New keys continue to arrive without a payee until this runs again, by design.
 */
export function backfillPayees(workspaceId: number): { created: number; assigned: number } {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT merchant_key AS key, COUNT(*) AS count FROM transactions
       WHERE workspace_id = ? AND payee_id IS NULL AND merchant_key IS NOT NULL AND merchant_key <> ''
       GROUP BY merchant_key`,
    )
    .all(workspaceId) as { key: string; count: number }[];
  let created = 0;
  let assigned = 0;
  db.transaction(() => {
    for (const row of rows) {
      const existing = db
        .prepare("SELECT id FROM payees WHERE workspace_id = ? AND name = ? COLLATE NOCASE")
        .get(workspaceId, row.key) as { id: number } | undefined;
      const payeeId = existing?.id ?? createPayee(workspaceId, row.key).id;
      if (!existing) created += 1;
      assigned += db
        .prepare(
          "UPDATE transactions SET payee_id = ? WHERE workspace_id = ? AND payee_id IS NULL AND merchant_key = ?",
        )
        .run(payeeId, workspaceId, row.key).changes;
    }
  })();
  return { created, assigned };
}

export interface PayeeReportRow {
  payeeId: number;
  name: string;
  transactions: number;
  spend: number;
}

export function payeeReport(workspaceId: number, from: string, to: string): PayeeReportRow[] {
  return getDb()
    .prepare(
      `SELECT p.id AS payeeId, p.name, COUNT(t.id) AS transactions,
              ROUND(COALESCE(SUM(-t.personal_amount), 0), 2) AS spend
       FROM payees p
       LEFT JOIN transactions t ON t.payee_id = p.id AND t.workspace_id = p.workspace_id
         AND t.date >= ? AND t.date <= ? AND t.status = 'completed' AND t.is_excluded = 0
         AND t.deleted_at IS NULL AND t.kind = 'expense'
       WHERE p.workspace_id = ?
       GROUP BY p.id ORDER BY spend DESC, p.name COLLATE NOCASE`,
    )
    .all(from, to, workspaceId) as PayeeReportRow[];
}
