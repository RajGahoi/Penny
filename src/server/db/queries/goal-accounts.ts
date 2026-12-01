import "server-only";

import { addDays } from "@/server/lib/date-utils";
import { getDb } from "@/server/db";

/** A goal can draw a percentage of several accounts; the same account may back several goals. */
export interface GoalAccountShare {
  accountId: number;
  name: string;
  sharePct: number;
  balance: number;
  asOf: string;
  source: "balance" | "transactions";
}

interface ShareRow {
  accountId: number;
  name: string;
  sharePct: number;
}

function goalBelongsTo(workspaceId: number, goalId: number): boolean {
  return (
    getDb()
      .prepare("SELECT 1 FROM goals WHERE workspace_id = ? AND id = ?")
      .get(workspaceId, goalId) !== undefined
  );
}

function accountBalance(
  workspaceId: number,
  accountId: number,
): { balance: number; asOf: string; source: "balance" | "transactions" } {
  const linked = getDb()
    .prepare(
      `SELECT balance, COALESCE(as_of, updated_at) AS asOf
       FROM account_balances WHERE workspace_id = ? AND account_id = ?
       ORDER BY COALESCE(as_of, updated_at) DESC LIMIT 1`,
    )
    .get(workspaceId, accountId) as { balance: number; asOf: string } | undefined;
  if (linked) return { balance: linked.balance, asOf: linked.asOf, source: "balance" };
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(charged_amount), 0) AS balance, COALESCE(MAX(date), '') AS asOf
       FROM transactions WHERE workspace_id = ? AND account_id = ? AND status = 'completed'
         AND is_excluded = 0 AND deleted_at IS NULL`,
    )
    .get(workspaceId, accountId) as { balance: number; asOf: string };
  return { balance: row.balance, asOf: row.asOf, source: "transactions" };
}

export function listGoalAccountShares(workspaceId: number, goalId: number): GoalAccountShare[] {
  const rows = getDb()
    .prepare(
      `SELECT l.account_id AS accountId, COALESCE(a.label, a.number, '') AS name,
              l.share_pct AS sharePct
       FROM goal_account_links l JOIN accounts a ON a.id = l.account_id
       WHERE l.goal_id = ? AND a.workspace_id = ? ORDER BY l.share_pct DESC, l.account_id`,
    )
    .all(goalId, workspaceId) as ShareRow[];
  return rows.map((row) => ({ ...row, ...accountBalance(workspaceId, row.accountId) }));
}

/** Replaces a goal's links. The DB trigger is the final guard; this validates before any write. */
export function setGoalAccountShares(
  workspaceId: number,
  goalId: number,
  shares: { accountId: number; sharePct: number }[],
): boolean {
  if (!goalBelongsTo(workspaceId, goalId)) return false;
  const clean = shares
    .map((share) => ({ accountId: Number(share.accountId), sharePct: Number(share.sharePct) }))
    .filter(
      (share) =>
        Number.isSafeInteger(share.accountId) &&
        share.accountId > 0 &&
        Number.isFinite(share.sharePct) &&
        share.sharePct > 0 &&
        share.sharePct <= 100,
    );
  if (clean.length !== shares.length) return false;
  const accountExists = getDb().prepare("SELECT 1 FROM accounts WHERE workspace_id = ? AND id = ?");
  if (clean.some((share) => !accountExists.get(workspaceId, share.accountId))) return false;
  const accountIds = [...new Set(clean.map((share) => share.accountId))];
  for (const accountId of accountIds) {
    const others =
      (
        getDb()
          .prepare(
            "SELECT COALESCE(SUM(share_pct), 0) AS total FROM goal_account_links WHERE account_id = ? AND goal_id <> ?",
          )
          .get(accountId, goalId) as { total: number }
      ).total ?? 0;
    const goalTotal = clean
      .filter((share) => share.accountId === accountId)
      .reduce((sum, share) => sum + share.sharePct, 0);
    if (others + goalTotal > 100.0001) return false;
  }
  return getDb().transaction(() => {
    getDb().prepare("DELETE FROM goal_account_links WHERE goal_id = ?").run(goalId);
    const insert = getDb().prepare(
      "INSERT INTO goal_account_links (goal_id, account_id, share_pct) VALUES (?, ?, ?)",
    );
    for (const share of clean) insert.run(goalId, share.accountId, share.sharePct);
    return true;
  })();
}

export interface GoalProgress {
  targetAmount: number;
  savedByShares: number;
  progressPct: number;
  asOf: string | null;
  accounts: GoalAccountShare[];
}

export function goalProgress(
  workspaceId: number,
  goal: { id: number; targetAmount: number },
): GoalProgress {
  const accounts = listGoalAccountShares(workspaceId, goal.id);
  const savedByShares =
    Math.round(
      accounts.reduce((sum, account) => sum + account.balance * (account.sharePct / 100), 0) * 100,
    ) / 100;
  return {
    targetAmount: goal.targetAmount,
    savedByShares,
    progressPct:
      goal.targetAmount > 0 ? Math.min(100, (savedByShares / goal.targetAmount) * 100) : 0,
    asOf: accounts.reduce<string | null>(
      (latest, account) => (!latest || account.asOf > latest ? account.asOf : latest),
      null,
    ),
    accounts,
  };
}

/**
 * Median monthly contribution over the last six complete months. Fewer than six complete months of
 * history returns null ("no pace"); it never turns a missing month into zero.
 */
export function goalPace(workspaceId: number, goalId: number, today: string): number | null {
  const first = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  const months: string[] = [];
  for (let i = 6; i >= 1; i--) {
    const date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - i, 1));
    months.push(date.toISOString().slice(0, 7));
  }
  const earliest = `${months[0]}-01`;
  const oldest = getDb()
    .prepare(
      `SELECT MIN(t.date) AS oldest FROM goal_links l JOIN transactions t ON t.id = l.transaction_id
       WHERE l.goal_id = ? AND t.workspace_id = ? AND t.status = 'completed'`,
    )
    .get(goalId, workspaceId) as { oldest: string | null };
  if (!oldest.oldest || oldest.oldest.slice(0, 7) > months[0]) return null;
  const rows = getDb()
    .prepare(
      `SELECT substr(t.date, 1, 7) AS month, SUM(l.contribution) AS total
       FROM goal_links l JOIN transactions t ON t.id = l.transaction_id
       WHERE l.goal_id = ? AND t.workspace_id = ? AND t.status = 'completed'
         AND t.date >= ? AND t.date < ?
       GROUP BY month`,
    )
    .all(goalId, workspaceId, earliest, addDays(`${today.slice(0, 7)}-01`, 0)) as {
    month: string;
    total: number;
  }[];
  const byMonth = new Map(rows.map((row) => [row.month, row.total]));
  const values = months.map((month) => byMonth.get(month) ?? 0).sort((a, b) => a - b);
  return Math.round(((values[3] + values[2]) / 2) * 100) / 100;
}
