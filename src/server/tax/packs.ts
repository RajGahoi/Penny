import "server-only";

import pack2026 from "@/lib/tax-packs/2026.json";

interface TaxPackSource {
  label: string;
  url: string;
  checkedAt: string;
}

export interface TaxPackDeadline {
  date: string;
  label: string;
  kind: "vat" | "tax" | "ni" | "other";
}

export interface YearTaxPack {
  year: number;
  checkedAt: string;
  vatRate: number;
  vatDueDay: number;
  creditPointValue: number;
  capitalGainsTax: number;
  sources: TaxPackSource[];
  incomeTaxBrackets: { upTo: number | null; rate: number }[];
  nationalInsurance: unknown;
  vatDeadlines: TaxPackDeadline[];
  taxDeadlines: TaxPackDeadline[];
  notes: string[];
}

const PACKS: Record<number, YearTaxPack> = {
  2026: pack2026 as YearTaxPack,
};

/** Versioned, reviewed figures only. A year without a pack is a visible absence, never a guess. */
export function getTaxPack(year: number): YearTaxPack | null {
  return PACKS[year] ?? null;
}
