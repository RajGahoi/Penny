import "server-only";

import { getDb } from "@/server/db";
import { getWorkspaceSetting, setWorkspaceSetting } from "@/server/db/queries/settings";

/** Balance drift is the bank's number minus the ledger's; anything above a cent needs a human. */
export interface ReconciliationItem {
  key: string;
  provider: string;
  accountNumber: string;
  currency: string;
  balance: number;
  asOf: string;
  drift: number;
  transactions: {
    id: number;
    date: string;
    description: string;
    amount: number;
    status: string;
  }[];
}

const SETTING = "reconcile_dismissed_v1";
const TOLERANCE = 0.01;

function dismissed(workspaceId: number): Set<string> {
  try {
    const parsed = JSON.parse(getWorkspaceSetting(workspaceId, SETTING) ?? "[]") as unknown;
    return new Set(
      Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [],
    );
  } catch {
    return new Set();
  }
}

export function reconciliationItems(workspaceId: number): ReconciliationItem[] {
  const skip = dismissed(workspaceId);
  const balances = getDb()
    .prepare(
      `SELECT b.provider, b.account_number AS accountNumber, b.account_id AS accountId,
              b.balance, COALESCE(b.as_of, b.updated_at) AS asOf, b.drift,
              COALESCE(a.currency, 'ILS') AS currency
       FROM account_balances b
       LEFT JOIN accounts a ON a.id = b.account_id AND a.workspace_id = b.workspace_id
       WHERE b.workspace_id = ? AND b.drift IS NOT NULL AND ABS(b.drift) >= ?
         AND NOT EXISTS (
           SELECT 1 FROM account_balances newer
           WHERE newer.workspace_id = b.workspace_id
             AND COALESCE(newer.account_id, -1) = COALESCE(b.account_id, -1)
             AND newer.account_number = b.account_number
             AND newer.provider = b.provider
             AND COALESCE(newer.as_of, newer.updated_at) > COALESCE(b.as_of, b.updated_at)
         )
       ORDER BY ABS(b.drift) DESC`,
    )
    .all(workspaceId, TOLERANCE) as Array<{
    provider: string;
    accountNumber: string;
    accountId: number | null;
    balance: number;
    asOf: string;
    drift: number;
    currency: string;
  }>;

  const transactions = getDb().prepare(
    `SELECT id, date, description, charged_amount AS amount, status
     FROM transactions
     WHERE workspace_id = ? AND provider = ? AND account_number = ?
       AND date >= ? AND status IN ('completed', 'pending') AND deleted_at IS NULL
     ORDER BY date DESC, id DESC LIMIT 25`,
  );

  return balances
    .map((balance) => {
      const key = `${balance.provider}|${balance.accountNumber}|${balance.asOf}`;
      return {
        key,
        provider: balance.provider,
        accountNumber: balance.accountNumber,
        currency: balance.currency,
        balance: balance.balance,
        asOf: balance.asOf,
        drift: Math.round(balance.drift * 100) / 100,
        transactions: transactions.all(
          workspaceId,
          balance.provider,
          balance.accountNumber,
          balance.asOf.slice(0, 10),
        ) as ReconciliationItem["transactions"],
      };
    })
    .filter((item) => !skip.has(item.key));
}

export function dismissReconciliation(workspaceId: number, key: string): boolean {
  if (!key || key.length > 300) return false;
  const current = dismissed(workspaceId);
  current.add(key);
  setWorkspaceSetting(workspaceId, SETTING, JSON.stringify([...current].slice(-200)));
  return true;
}
