-- Device/session posture (G26). A session row gets the address and user agent at sign-in so the
-- household can see where it is signed in and revoke one device immediately. The token hash stays
-- the primary key; it is an opaque id and cannot be turned back into the cookie token.
ALTER TABLE user_sessions ADD COLUMN created_at TEXT;
ALTER TABLE user_sessions ADD COLUMN last_seen_at TEXT;
ALTER TABLE user_sessions ADD COLUMN user_agent TEXT;
ALTER TABLE user_sessions ADD COLUMN ip TEXT;

UPDATE user_sessions SET created_at = datetime('now') WHERE created_at IS NULL;
UPDATE user_sessions SET last_seen_at = created_at WHERE last_seen_at IS NULL;

CREATE INDEX idx_user_sessions_user ON user_sessions(user_id);
