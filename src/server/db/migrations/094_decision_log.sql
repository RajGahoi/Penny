-- What the household decided, what it expected, and what happened. This is the coach's
-- memory of outcomes, not a ledger: no amounts move here.
CREATE TABLE decision_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  insight_key TEXT NOT NULL,
  action TEXT NOT NULL,
  expected_impact REAL,
  decided_at TEXT NOT NULL DEFAULT (datetime('now')),
  review_at TEXT,
  outcome TEXT,
  measured_at TEXT,
  note TEXT
);
CREATE INDEX idx_decision_log_workspace
  ON decision_log(workspace_id, decided_at DESC);
