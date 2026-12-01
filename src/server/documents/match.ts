import "server-only";

import { getDb } from "@/server/db";
import { utcDay } from "@/lib/dates";

export interface ReceiptCandidate {
  transactionId: number;
  score: number;
  amount: number;
  date: string;
  description: string;
}

const DAY = 24 * 60 * 60 * 1000;

const dayValue = (iso: string) => Date.parse(`${iso.slice(0, 10)}T12:00:00Z`);

/** Lower-case words without punctuation, so "שופרסל סניף 12" meets "שופרסל". */
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((t) => t.length >= 2);
}

function merchantScore(a: string, b: string): number {
  const left = new Set(tokens(a));
  const right = new Set(tokens(b));
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared++;
  return shared / Math.max(left.size, right.size);
}

/**
 * A receipt matches an expense at amount ±2%, date ±3 days and a similar merchant. The caller still
 * shows the match; nothing is linked unless the user approves it.
 */
export function matchReceipt(
  workspaceId: number,
  receipt: { merchant: string; date: string; amount: number },
): ReceiptCandidate | null {
  const target = dayValue(receipt.date);
  if (!Number.isFinite(target) || receipt.amount <= 0) return null;
  const rows = getDb()
    .prepare(
      `SELECT id, date, description, ABS(charged_amount) AS amount
       FROM transactions
       WHERE workspace_id = ? AND kind = 'expense' AND status = 'completed' AND is_excluded = 0
         AND ABS(charged_amount) BETWEEN ? AND ?
         AND date >= ? AND date <= ?`,
    )
    .all(
      workspaceId,
      receipt.amount * 0.98,
      receipt.amount * 1.02,
      utcDay(new Date(target - 3 * DAY)),
      utcDay(new Date(target + 3 * DAY)),
    ) as { id: number; date: string; description: string; amount: number }[];

  let best: ReceiptCandidate | null = null;
  for (const row of rows) {
    const amountScore = 1 - Math.min(1, Math.abs(row.amount - receipt.amount) / receipt.amount);
    const dateScore = 1 - Math.min(1, Math.abs(dayValue(row.date) - target) / (4 * DAY));
    const nameScore = merchantScore(receipt.merchant, row.description);
    const score = amountScore * 0.35 + dateScore * 0.25 + nameScore * 0.4;
    if (score < 0.9) continue;
    if (!best || score > best.score) {
      best = {
        transactionId: row.id,
        score: Math.round(score * 100) / 100,
        amount: row.amount,
        date: row.date.slice(0, 10),
        description: row.description,
      };
    }
  }
  return best;
}
