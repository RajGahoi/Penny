-- Home reads one workspace's completed, non-excluded spend/cash rows for a date range and the
-- refund's largest allocation. These covering indexes keep those reads off the whole table.
CREATE INDEX IF NOT EXISTS idx_transactions_home_rows
  ON transactions(workspace_id, status, is_excluded, flow_type, date);

CREATE INDEX IF NOT EXISTS idx_allocations_transaction_amount
  ON transaction_allocations(transaction_id, amount_cents DESC);
