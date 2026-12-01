/**
 * OFX/QFX import. Penny exports OFX 2.1 (see ../ofx.ts); banks and card issuers send either the SGML
 * 1.x dialect (unclosed tags) or the XML 2.x one. Both put each movement in STMTTRN with the same
 * field names, so one tolerant reader handles both without a native dependency.
 */
interface OfxTransaction {
  fitId: string | null;
  date: string;
  amount: number;
  currency: string;
  description: string;
  memo: string | null;
  type: string | null;
}

export interface OfxStatement {
  accountNumber: string | null;
  currency: string;
  transactions: OfxTransaction[];
}

const tag = (block: string, name: string): string | null => {
  const match = block.match(new RegExp(`<${name}>\\s*([^<\\r\\n]*)`, "i"));
  return match?.[1]?.trim() || null;
};

/** OFX dates: YYYYMMDD[HHMMSS[.sss]][zone]. Keep the calendar day the issuer wrote. */
export function ofxDate(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.trim().match(/^(\d{4})(\d{2})(\d{2})/);
  if (!digits) return null;
  return `${digits[1]}-${digits[2]}-${digits[3]}`;
}

function amount(raw: string | null): number | null {
  if (!raw) return null;
  const value = Number(raw.replace(/[,+]/g, "").replace(/^−/, "-"));
  return Number.isFinite(value) ? value : null;
}

export function parseOfx(content: string): OfxStatement {
  const text = content.replace(/^\uFEFF/, "");
  const currency = (tag(text, "CURDEF") ?? "ILS").toUpperCase();
  const accountNumber = tag(text, "ACCTID");
  const transactions: OfxTransaction[] = [];

  const blocks = text.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi);
  for (const match of blocks) {
    const block = match[1];
    const date = ofxDate(tag(block, "DTPOSTED") ?? tag(block, "DTUSER"));
    const value = amount(tag(block, "TRNAMT"));
    if (!date || value == null) continue;
    const name = tag(block, "NAME");
    const memo = tag(block, "MEMO");
    const description = [name, memo && memo !== name ? memo : null]
      .filter((part): part is string => Boolean(part))
      .join(" · ");
    transactions.push({
      fitId: tag(block, "FITID"),
      date,
      amount: value,
      currency,
      description: description || "OFX transaction",
      memo,
      type: tag(block, "TRNTYPE"),
    });
  }

  return { accountNumber, currency, transactions };
}
