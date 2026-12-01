-- Per-file consent and the fact that a model helped, kept beside the proposal so review can
-- show it and a later re-run can tell deterministic work from a cloud call.
ALTER TABLE document_inbox ADD COLUMN consent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE document_inbox ADD COLUMN used_ai INTEGER NOT NULL DEFAULT 0;
