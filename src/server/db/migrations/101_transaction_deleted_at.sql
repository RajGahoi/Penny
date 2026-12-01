-- Trash (101). A deletion the person asked for is recoverable; a sync/import prune stays a hard
-- delete because the source no longer has the row. Every spend and cash view filters deleted rows.
ALTER TABLE transactions ADD COLUMN deleted_at TEXT;
CREATE INDEX idx_transactions_deleted ON transactions(workspace_id, deleted_at)
  WHERE deleted_at IS NOT NULL;

DROP VIEW IF EXISTS v_spend_rows;
CREATE VIEW v_spend_rows AS
SELECT
  ct.workspace_id AS workspace_id,
  ct.id AS transaction_id,
  ct.account_number AS account_number,
  ct.date AS date,
  ct.provider AS provider,
  CASE WHEN t.flow_type = 'refund'
       THEN COALESCE(
         (SELECT a.category_id FROM transaction_allocations a
          WHERE a.transaction_id = p.id ORDER BY a.amount_cents DESC LIMIT 1),
         p.category_id,
         ct.category_id)
       ELSE ct.category_id END AS category_id,
  ct.personal_amount AS personal_amount,
  -ct.personal_amount AS spend
FROM category_transactions ct
JOIN transactions t ON t.id = ct.id
LEFT JOIN transactions p ON p.id = t.linked_txn_id
WHERE ct.status = 'completed'
  AND ct.is_excluded = 0
  AND t.deleted_at IS NULL
  AND p.deleted_at IS NULL
  AND t.flow_type IN ('expense','refund','loan_repayment','fee')
  AND ct.charged_amount <> 0;

DROP VIEW IF EXISTS v_cash_rows;
CREATE VIEW v_cash_rows AS
SELECT
  id AS transaction_id,
  workspace_id,
  account_number,
  date,
  provider,
  kind,
  flow_type,
  charged_amount,
  CASE WHEN flow_type IN ('transfer_internal','loan_drawdown') THEN 0 ELSE charged_amount END AS cash_amount
FROM transactions
WHERE status = 'completed' AND is_excluded = 0 AND deleted_at IS NULL;
