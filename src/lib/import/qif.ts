/**
 * QIF (Quicken / MS Money) is a line-oriented format: a record starts with a two-character code.
 * D dates in QIF are usually MM/DD/YYYY or DD/MM/YYYY depending on the source locale; Penny asks the
 * import mapping to confirm the date column, and this reader returns ISO when the month is valid.
 */
export interface QifTransaction {
  date: string;
  amount: number;
  payee: string;
  memo: string | null;
  category: string | null;
  cleared: string | null;
}

function qifDate(raw: string): string | null {
  const clean = raw.replace(/[^0-9]/g, "");
  if (clean.length !== 8) return null;
  const first = clean.slice(0, 2);
  const second = clean.slice(2, 4);
  const year = clean.slice(4);
  const a = Number(first);
  const b = Number(second);
  // Prefer MM/DD unless the first part cannot be a month.
  const month = a > 12 && b <= 12 ? b : a;
  const day = a > 12 && b <= 12 ? a : b;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseQif(content: string): QifTransaction[] {
  const transactions: QifTransaction[] = [];
  let current: Partial<QifTransaction> | null = null;
  const flush = () => {
    if (current?.date && current.amount != null && current.payee)
      transactions.push({
        date: current.date,
        amount: current.amount,
        payee: current.payee,
        memo: current.memo ?? null,
        category: current.category ?? null,
        cleared: current.cleared ?? null,
      });
    current = null;
  };
  for (const rawLine of content.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("^")) {
      flush();
      continue;
    }
    const code = line[0];
    const value = line.slice(1).trim();
    if (code === "D") {
      const date = qifDate(value);
      if (!current) current = {};
      if (date) current.date = date;
    } else if (code === "T") {
      const amount = Number(value.replace(/[,$]/g, ""));
      if (!current) current = {};
      if (Number.isFinite(amount)) current.amount = amount;
    } else if (code === "P") {
      if (!current) current = {};
      current.payee = value;
    } else if (code === "M") {
      if (!current) current = {};
      current.memo = value;
    } else if (code === "L") {
      if (!current) current = {};
      current.category = value;
    } else if (code === "C") {
      if (!current) current = {};
      current.cleared = value;
    }
  }
  flush();
  return transactions;
}
