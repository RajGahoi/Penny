-- External account identity (098). An aggregator or broker account id is not an account number, and
-- the same masked number may exist at two providers. The link table is the source of truth for an
-- external id; accounts.number stays the human identifier (last4 or alias).
CREATE TABLE external_account_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  connection_id TEXT,
  external_account_id TEXT NOT NULL,
  institution TEXT,
  currency TEXT,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(workspace_id, source, external_account_id)
);

CREATE INDEX idx_external_account_links_account ON external_account_links(account_id);
CREATE INDEX idx_external_account_links_connection
  ON external_account_links(workspace_id, source, connection_id);

-- A transaction keeps the source's stable id beside its computed dedup hash. The hash still links a
-- file import to a later sync; the external id makes a repeat sync idempotent without relying on text.
ALTER TABLE transactions ADD COLUMN external_source TEXT;
ALTER TABLE transactions ADD COLUMN external_id TEXT;

CREATE UNIQUE INDEX idx_transactions_external_id
  ON transactions(workspace_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

-- Wise already stores a stable identifier on every row. Backfill it, but let duplicate legacy rows
-- keep their current state rather than fail the migration; the partial unique index rejects them.
UPDATE OR IGNORE transactions
SET external_source = 'wise', external_id = identifier
WHERE provider = 'wise' AND identifier IS NOT NULL AND identifier <> '';
