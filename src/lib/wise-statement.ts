/**
 * Wise statement files. Two CSV layouts are in use:
 *
 * - "balance": the per-currency balance statement (Statements → Balance statement → CSV):
 *   TransferWise ID, Date, Amount, Currency, Description, Payee Name, Payer Name, Merchant, …
 *   Amount is signed and in the balance's currency.
 * - "history": the all-transactions export (Transactions → Download → CSV):
 *   ID, Status, Direction, Created on, Finished on, Source amount (after fees), Source currency,
 *   Source fee amount, Target amount (after fees), Target currency, Source name, Target name, …
 *
 * Both become rows in their own currency. Conversions between your own balances are skipped,
 * as the activity feed skips them: they are not spending or income.
 */

import { utcDay } from "@/lib/dates";

interface WiseStatementRow {
  /** YYYY-MM-DD. */
  date: string;
  /** Signed: money out is negative. */
  amount: number;
  currency: string;
  description: string;
  memo?: string;
  identifier?: string;
  status: "completed";
}

export interface WiseStatement {
  format: "balance" | "history";
  rows: WiseStatementRow[];
  skipped: number;
}

const norm = (s: string | undefined) => (s ?? "").replace(/^﻿/, "").trim().toLowerCase();

/** "2024-01-05 10:22:33", "05-01-2024", "05/01/2024 10:22" → "2024-01-05". */
export function parseWiseDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/)))
    [d, m, y] = [+match[1], +match[2], +match[3]];
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return utcDay(dt);
}

const num = (raw: string | undefined): number | null => {
  const s = (raw ?? "").replace(/[,\s]/g, "").replace(/−/g, "-");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

const joinMemo = (parts: (string | undefined)[], description: string) => {
  const uniq = [...new Set(parts.map(clean).filter((p) => p && p !== description))];
  return uniq.length ? uniq.join(" · ") : undefined;
};

/** Finds the header row (first 5 rows) and returns a column getter, or null when it is not a Wise file. */
function headerOf(
  table: string[][],
  required: string[],
): { at: number; col: (row: string[], name: string) => string | undefined } | null {
  for (let at = 0; at < Math.min(5, table.length); at++) {
    const header = table[at].map(norm);
    if (required.every((r) => header.includes(r))) {
      const index = new Map(header.map((h, i) => [h, i] as const));
      return {
        at,
        col: (row, name) => {
          const i = index.get(name);
          return i == null ? undefined : row[i];
        },
      };
    }
  }
  return null;
}

function parseBalanceStatement(table: string[][]): WiseStatement | null {
  const h = headerOf(table, ["date", "amount", "currency", "description"]);
  if (!h) return null;
  const idCol = (r: string[]) => h.col(r, "transferwise id") ?? h.col(r, "id");
  if (!table[h.at].map(norm).some((c) => c === "transferwise id" || c === "running balance"))
    return null;
  const rows: WiseStatementRow[] = [];
  let skipped = 0;
  for (const r of table.slice(h.at + 1)) {
    if (r.every((c) => !c.trim())) continue;
    const date = parseWiseDate(h.col(r, "date"));
    const amount = num(h.col(r, "amount"));
    const currency = clean(h.col(r, "currency")).toUpperCase();
    const identifier = clean(idCol(r)) || undefined;
    const rawDescription = clean(h.col(r, "description"));
    if (!date || amount == null || amount === 0 || !/^[A-Z]{3}$/.test(currency)) {
      skipped++;
      continue;
    }
    // Converting between your own balances.
    if (/^BALANCE[-_]/i.test(identifier ?? "") && /^convert/i.test(rawDescription)) {
      skipped++;
      continue;
    }
    const description =
      clean(h.col(r, "merchant")) ||
      clean(h.col(r, "payee name")) ||
      clean(h.col(r, "payer name")) ||
      rawDescription ||
      "Wise transaction";
    rows.push({
      date,
      amount,
      currency,
      description,
      memo: joinMemo(
        [rawDescription, h.col(r, "payment reference"), h.col(r, "note")],
        description,
      ),
      identifier,
      status: "completed",
    });
  }
  return { format: "balance", rows, skipped };
}

function parseHistory(table: string[][]): WiseStatement | null {
  const h = headerOf(table, ["id", "status", "direction", "source currency", "target currency"]);
  if (!h) return null;
  const rows: WiseStatementRow[] = [];
  let skipped = 0;
  for (const r of table.slice(h.at + 1)) {
    if (r.every((c) => !c.trim())) continue;
    const status = clean(h.col(r, "status")).toUpperCase();
    const direction = clean(h.col(r, "direction")).toUpperCase();
    const date = parseWiseDate(h.col(r, "finished on") || h.col(r, "created on"));
    const identifier = clean(h.col(r, "id")) || undefined;
    const reference = h.col(r, "reference");
    if (status !== "COMPLETED" || !date || (direction !== "OUT" && direction !== "IN")) {
      skipped++;
      continue;
    }
    let amount: number | null;
    let currency: string;
    let description: string;
    if (direction === "OUT") {
      currency = clean(h.col(r, "source currency")).toUpperCase();
      const sent = num(h.col(r, "source amount (after fees)"));
      const feeCurrency = clean(h.col(r, "source fee currency")).toUpperCase();
      const fee =
        feeCurrency === currency || !feeCurrency ? (num(h.col(r, "source fee amount")) ?? 0) : 0;
      amount = sent == null ? null : -(Math.abs(sent) + Math.abs(fee));
      description = clean(h.col(r, "target name"));
    } else {
      currency = clean(h.col(r, "target currency")).toUpperCase();
      const got = num(h.col(r, "target amount (after fees)"));
      amount = got == null ? null : Math.abs(got);
      description = clean(h.col(r, "source name"));
    }
    if (amount == null || amount === 0 || !/^[A-Z]{3}$/.test(currency)) {
      skipped++;
      continue;
    }
    description ||= clean(reference) || "Wise transaction";
    rows.push({
      date,
      amount: Math.round(amount * 100) / 100,
      currency,
      description,
      memo: joinMemo([reference, h.col(r, "category"), h.col(r, "note")], description),
      identifier,
      status: "completed",
    });
  }
  return { format: "history", rows, skipped };
}

/** Rows of a Wise statement table, or null when the table is not a Wise export. */
export function parseWiseStatement(table: string[][]): WiseStatement | null {
  return parseHistory(table) ?? parseBalanceStatement(table);
}
