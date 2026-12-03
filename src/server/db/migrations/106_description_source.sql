-- A description typed by the person survives a later sync that adopts this row. Rows the person
-- created (cash/manual) are user text by definition; bank and file rows default to the source text.
ALTER TABLE transactions ADD COLUMN description_source TEXT NOT NULL DEFAULT 'bank';
UPDATE transactions SET description_source = 'user' WHERE provider IN ('cash', 'manual');
