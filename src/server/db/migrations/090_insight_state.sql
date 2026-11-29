-- Insight lifecycle: what the household did with each ranked insight.
CREATE TABLE insight_state (
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('seen', 'planned', 'done', 'dismissed', 'snoozed')),
  snoozed_until TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (workspace_id, key)
);
CREATE INDEX idx_insight_state_workspace ON insight_state(workspace_id, status);
