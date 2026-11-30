-- One place for every document a household drops in. A row is a proposal until the
-- user approves it; nothing here writes to transactions, assets, policies or reports.
CREATE TABLE document_inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other'
    CHECK (kind IN ('statement', 'pension_report', 'insurance_policy', 'receipt', 'tax_form', 'other')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'extracting', 'needs_review', 'approved', 'rejected', 'failed')),
  confidence REAL,
  extraction_json TEXT,
  result_json TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT,
  applied_at TEXT,
  UNIQUE (workspace_id, sha256)
);
CREATE INDEX idx_document_inbox_workspace_status
  ON document_inbox(workspace_id, status, created_at DESC);
