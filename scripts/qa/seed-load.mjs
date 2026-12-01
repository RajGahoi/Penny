#!/usr/bin/env node
/**
 * Builds a disposable database for the load and soak gates. The dataset is deterministic: the
 * same date, category, merchant and amount at every run, so a p95 change is not a data change.
 *
 *   node scripts/qa/seed-load.mjs --rows 36000
 *   PENNY_DATA_DIR=qa/.load-data npm run start
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const MIGRATIONS = path.join(ROOT, "src/server/db/migrations");
const args = process.argv.slice(2);
const valueOf = (flag, fallback) => {
  const index = args.indexOf(flag);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const rows = Math.max(1, Number(valueOf("--rows", "36000")));
const out = path.resolve(ROOT, valueOf("--out", path.join("qa", ".load-data")));
const merchants = [
  "Supermarket",
  "Coffee",
  "Fuel",
  "Pharmacy",
  "Electricity",
  "Rent",
  "Restaurant",
  "Online shop",
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const db = new Database(path.join(out, "penny.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const files = fs
  .readdirSync(MIGRATIONS)
  .filter((name) => name.endsWith(".sql"))
  .sort();
for (const file of files) db.exec(fs.readFileSync(path.join(MIGRATIONS, file), "utf8"));
db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE,
  applied_at TEXT NOT NULL DEFAULT (datetime('now')))`);
const record = db.prepare("INSERT OR IGNORE INTO _migrations (name) VALUES (?)");
for (const file of files) record.run(file);

// Two schema steps live in TypeScript, not in their .sql files. Mirror them here, then leave 049
// pending so the server's own migration still runs the hook if this database is opened directly.
const goalColumns = new Set(
  db
    .prepare("PRAGMA table_info(goals)")
    .all()
    .map((column) => column.name),
);
if (!goalColumns.has("kind"))
  db.exec("ALTER TABLE goals ADD COLUMN kind TEXT NOT NULL DEFAULT 'general'");
if (!goalColumns.has("details")) db.exec("ALTER TABLE goals ADD COLUMN details TEXT");
db.prepare("DELETE FROM _migrations WHERE name = '049_goal_details.sql'").run();

const workspace = db.prepare("SELECT id FROM workspaces ORDER BY id LIMIT 1").get();
if (!workspace) throw new Error("migrations did not create a workspace");
if ((db.prepare("SELECT COUNT(*) AS n FROM profiles").get().n ?? 0) === 0) {
  db.prepare("INSERT INTO profiles (workspace_id, name) VALUES (?, 'Load')").run(workspace.id);
}

db.prepare(
  "INSERT INTO bank_credentials (workspace_id, provider, credentials_encrypted, iv, auth_tag) VALUES (?, 'leumi', x'00', x'00', x'00')",
).run(workspace.id);
const account = db
  .prepare(
    "INSERT INTO accounts (workspace_id, provider, kind, number, label, currency) VALUES (?, 'leumi', 'bank', '1001', 'Load checking', 'ILS')",
  )
  .run(workspace.id).lastInsertRowid;
const categories = db
  .prepare("SELECT id FROM categories WHERE workspace_id=? AND kind='expense' ORDER BY id")
  .all(workspace.id);
const income = db
  .prepare("SELECT id FROM categories WHERE workspace_id=? AND kind='income' ORDER BY id LIMIT 1")
  .get(workspace.id);
if (!categories.length || !income) throw new Error("migrations did not seed categories");

const run = db
  .prepare(
    "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'leumi', datetime('now'), 'completed', '2020-01-01')",
  )
  .run(workspace.id).lastInsertRowid;

const insert = db.prepare(
  `INSERT INTO transactions
     (workspace_id, account_number, account_id, date, processed_date, original_amount,
      original_currency, charged_amount, charged_currency, description, type, status, provider,
      sync_run_id, dedup_hash, dedup_sequence, kind, flow_type, category_id, category_source,
      is_excluded, needs_review)
   VALUES (?, '1001', ?, ?, ?, ?, 'ILS', ?, 'ILS', ?, 'normal', 'completed', 'leumi',
     ?, ?, 0, ?, ?, ?, 'user', 0, 0)`,
);

// Keep the same shape every day, but anchor it to today: current-month reads must see rows.
const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const insertAll = db.transaction(() => {
  for (let index = 0; index < rows; index++) {
    const day = new Date(today.getTime() - (index % 720) * 86_400_000);
    const date = day.toISOString().slice(0, 10);
    const isIncome = index % 500 === 0;
    const amount = isIncome ? 12000 : -((index % 400) + 5.5);
    const category = isIncome ? income.id : categories[index % categories.length].id;
    insert.run(
      workspace.id,
      account,
      date,
      date,
      amount,
      amount,
      isIncome ? "Salary" : merchants[index % merchants.length],
      run,
      `load-${index}`,
      isIncome ? "income" : "expense",
      isIncome ? "income" : "expense",
      category,
    );
  }
});
insertAll();

// `/api/budgets` is one of the load scenarios; seed enough budget rows to exercise its payload.
const insertBudget = db.prepare(
  "INSERT INTO budgets (workspace_id, category_id, monthly_amount, is_auto) VALUES (?, ?, ?, 0)",
);
const budgetCategories = categories.slice(0, Math.min(10, categories.length));
budgetCategories.forEach((category, index) => {
  insertBudget.run(workspace.id, category.id, 350 + index * 75);
});

const count = db.prepare("SELECT COUNT(*) AS n FROM transactions").get().n;
db.close();

fs.writeFileSync(
  path.join(out, "seed.json"),
  `${JSON.stringify({ rows: count, out: path.relative(ROOT, out) }, null, 2)}\n`,
);
console.log(`seeded ${count} transactions in ${path.relative(ROOT, out)}`);
