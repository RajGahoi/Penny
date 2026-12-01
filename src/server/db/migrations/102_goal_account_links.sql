-- Goal account shares (102). A goal may draw on several accounts by percentage. Each account can
-- back several goals, but the shares promised from one account never exceed 100%.
CREATE TABLE goal_account_links (
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  share_pct REAL NOT NULL CHECK (share_pct > 0 AND share_pct <= 100),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (goal_id, account_id)
);

CREATE INDEX idx_goal_account_links_account ON goal_account_links(account_id);

CREATE TRIGGER goal_account_links_share_insert
BEFORE INSERT ON goal_account_links
WHEN (
  SELECT COALESCE(SUM(share_pct), 0) FROM goal_account_links
  WHERE account_id = NEW.account_id AND goal_id <> NEW.goal_id
) + NEW.share_pct > 100.0001
BEGIN
  SELECT RAISE(ABORT, 'goal_account_share_over_100');
END;

CREATE TRIGGER goal_account_links_share_update
BEFORE UPDATE ON goal_account_links
WHEN (
  SELECT COALESCE(SUM(share_pct), 0) FROM goal_account_links
  WHERE account_id = NEW.account_id
    AND NOT (goal_id = OLD.goal_id AND account_id = OLD.account_id)
) + NEW.share_pct > 100.0001
BEGIN
  SELECT RAISE(ABORT, 'goal_account_share_over_100');
END;
