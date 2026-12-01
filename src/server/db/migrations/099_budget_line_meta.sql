-- Budget presentation and line goals (099). The schedule itself stays in the plan JSON, so this is
-- additive and needs no new table: groups and account scope belong to the monthly default, while a
-- sinking fund is a property of the period line.
ALTER TABLE budgets ADD COLUMN group_label TEXT;
ALTER TABLE budgets ADD COLUMN account_scope TEXT;

ALTER TABLE budget_lines ADD COLUMN goal_amount REAL;
ALTER TABLE budget_lines ADD COLUMN goal_due TEXT;
