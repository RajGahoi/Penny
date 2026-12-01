#!/usr/bin/env node
/**
 * Profiles the reads behind /api/home against the deterministic 36k dataset. It prints the query
 * plan and average wall time per section, so a budget miss names the section to fix instead of
 * blaming "the dashboard".
 *
 *   npm run qa:seed-load -- --rows 36000
 *   npm run qa:profile-home [-- --runs 5]
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const args = process.argv.slice(2);
const valueOf = (flag, fallback) => {
  const index = args.indexOf(flag);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const dataDir = path.resolve(ROOT, valueOf("--data", path.join("qa", ".load-data")));
const runs = Math.max(1, Number(valueOf("--runs", "5")));
const dbFile = path.join(dataDir, "penny.db");
if (!fs.existsSync(dbFile)) {
  console.error(`No load database at ${dbFile}. Run: npm run qa:seed-load -- --rows 36000`);
  process.exit(1);
}

const db = new Database(dbFile, { readonly: true });
const workspace = db.prepare("SELECT id FROM workspaces ORDER BY id LIMIT 1").get();
if (!workspace) {
  console.error("The load database has no workspace; reseed it.");
  process.exit(1);
}

const ws = workspace.id;
const now = new Date();
const to = now.toISOString().slice(0, 10);
const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);

const sections = [
  {
    name: "recent-transactions",
    sql: `SELECT t.id, t.date, t.description, t.charged_amount AS chargedAmount,
                 t.charged_currency AS chargedCurrency, t.kind,
                 c.name AS categoryName, c.color AS categoryColor, c.icon AS categoryIcon
          FROM transactions t
          LEFT JOIN categories c ON t.category_id = c.id
          WHERE t.workspace_id = ? AND t.status = 'completed' AND t.kind != 'transfer'
            AND t.is_excluded = 0
          ORDER BY t.date DESC, t.id DESC
          LIMIT ?`,
    params: [ws, 8],
  },
  {
    name: "needs-attention-uncategorized",
    sql: `SELECT COUNT(*) AS count FROM transactions
          WHERE workspace_id = ? AND category_id IS NULL AND kind = 'expense'
            AND status = 'completed' AND is_excluded = 0`,
    params: [ws],
  },
  {
    name: "needs-attention-low-confidence",
    sql: `SELECT COUNT(*) AS count FROM transactions
          WHERE workspace_id = ? AND ai_confidence IS NOT NULL AND ai_confidence <= 4
            AND category_source = 'ai' AND status = 'completed' AND is_excluded = 0`,
    params: [ws],
  },
  {
    name: "needs-attention-flagged",
    sql: `SELECT COUNT(*) AS count FROM transactions
          WHERE workspace_id = ? AND needs_review = 1 AND status = 'completed' AND is_excluded = 0`,
    params: [ws],
  },
  {
    name: "historical-trend",
    sql: `SELECT substr(date, 1, 7) AS month, COALESCE(SUM(spend), 0) AS total
          FROM v_spend_rows
          WHERE workspace_id = ? AND date >= ? AND date <= ?
          GROUP BY month`,
    params: [ws, from, to],
  },
  {
    name: "bank-health-runs",
    sql: `SELECT credential_id AS credentialId, status, completed_at AS completedAt
          FROM (
            SELECT credential_id, status, completed_at,
                   ROW_NUMBER() OVER (PARTITION BY credential_id ORDER BY started_at DESC, id DESC) AS rn
            FROM sync_runs WHERE workspace_id = ?
          ) WHERE rn = 1`,
    params: [ws],
  },
  {
    name: "category-snapshot",
    sql: `SELECT category_id AS categoryId, SUM(spend) AS amount
          FROM v_spend_rows
          WHERE workspace_id = ? AND date >= ? AND date <= ? AND category_id IS NOT NULL
          GROUP BY category_id`,
    params: [ws, from, to],
  },
  {
    name: "category-trend",
    sql: `SELECT COALESCE(c.parent_id, c.id) AS parentCategoryId,
                 substr(t.date, 1, 7) AS month, SUM(t.spend) AS amount
          FROM v_spend_rows t JOIN categories c ON c.id = t.category_id
          WHERE t.workspace_id = ? AND t.date >= ? AND t.date <= ?
          GROUP BY parentCategoryId, month`,
    params: [ws, `${from.slice(0, 4)}-01-01`, to],
  },
];

const rows = db.prepare("SELECT COUNT(*) AS n FROM transactions").get().n;
console.log(`profiling /api/home on ${rows} rows (${runs} run(s), ${from}..${to})\n`);

for (const section of sections) {
  const statement = db.prepare(section.sql);
  const plan = db.prepare(`EXPLAIN QUERY PLAN ${section.sql}`).all(...section.params);
  const started = process.hrtime.bigint();
  for (let index = 0; index < runs; index++) statement.all(...section.params);
  const ms = Number(process.hrtime.bigint() - started) / 1e6 / runs;
  console.log(`${section.name.padEnd(34)} ${ms.toFixed(1).padStart(7)} ms`);
  for (const step of plan) console.log(`  ${step.detail}`);
  console.log("");
}

db.close();
