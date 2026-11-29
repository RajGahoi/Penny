-- A claim document can carry its own status, so the insurance page can show
-- what is still open without a separate claims table.
ALTER TABLE insurance_documents ADD COLUMN claim_status TEXT
  CHECK (claim_status IN ('open', 'submitted', 'approved', 'paid', 'rejected'));
