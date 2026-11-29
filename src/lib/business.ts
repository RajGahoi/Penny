export interface TaxReserve {
  pct: number;
  reserve: number;
  free: number;
}

/**
 * A self-employed cash buffer, not a tax calculation. The owner picks the percentage;
 * only positive net income reserves anything, and the result never changes the ledger.
 */
export function taxReserve(net: number, pct: number): TaxReserve {
  const rate = Math.min(100, Math.max(0, Number.isFinite(pct) ? pct : 0));
  const reserve = Math.max(0, net) * (rate / 100);
  return { pct: rate, reserve, free: net - reserve };
}
