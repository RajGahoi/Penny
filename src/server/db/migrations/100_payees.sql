-- Payees (100). A merchant key is a learning key, not a person or business. Payees hold the name,
-- its aliases and the default category; transactions point at a payee when one is known. Merging
-- adds an alias and never rewrites history, so a bad bank description can be fixed without loss.
CREATE TABLE payees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  default_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  default_kind TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(workspace_id, name)
);

CREATE INDEX idx_payees_workspace ON payees(workspace_id);
CREATE INDEX idx_payees_default_category ON payees(workspace_id, default_category_id);

CREATE TABLE payee_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  payee_id INTEGER NOT NULL REFERENCES payees(id) ON DELETE CASCADE,
  source_key TEXT,
  raw_pattern TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(workspace_id, payee_id, raw_pattern)
);

CREATE INDEX idx_payee_aliases_payee ON payee_aliases(payee_id);
CREATE INDEX idx_payee_aliases_workspace_pattern ON payee_aliases(workspace_id, raw_pattern);

ALTER TABLE transactions ADD COLUMN payee_id INTEGER REFERENCES payees(id) ON DELETE SET NULL;
CREATE INDEX idx_transactions_payee ON transactions(workspace_id, payee_id);
