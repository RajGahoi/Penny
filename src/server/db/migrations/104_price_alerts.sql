-- Price alerts for watchlist symbols. One row per threshold; a quote at or past the threshold marks it
-- triggered and keeps the row for history instead of deleting it.
CREATE TABLE price_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('above', 'below')),
  price REAL NOT NULL CHECK (price > 0),
  active INTEGER NOT NULL DEFAULT 1,
  triggered_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(workspace_id, symbol, direction, price)
);

CREATE INDEX idx_price_alerts_workspace ON price_alerts(workspace_id, active);
