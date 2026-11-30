-- Custom events only. Bills, renewals, goal dates and tax deadlines are derived on read,
-- so changing a policy or a goal can never leave a stale stored event behind.
CREATE TABLE calendar_reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  end_date TEXT,
  kind TEXT NOT NULL DEFAULT 'custom'
    CHECK (kind IN ('custom', 'deadline', 'renewal', 'bill', 'goal', 'document')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_calendar_reminders_workspace_date
  ON calendar_reminders(workspace_id, date);
