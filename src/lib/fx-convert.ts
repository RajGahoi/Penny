import { rateOn, type DailyRates } from "./fx-markup";

/** Convert an amount with a daily close; null means "no rate", never zero or a guessed rate. */
export function convertToIls(
  amount: number,
  currency: string,
  rates: DailyRates,
  date: string,
): number | null {
  if (currency.toUpperCase() === "ILS") return Math.round(amount * 100) / 100;
  const rate = rateOn(rates[currency.toUpperCase()] ?? [], date);
  return rate == null ? null : Math.round(amount * rate * 100) / 100;
}

export interface MoneyDisplay {
  original: number;
  currency: string;
  ils: number | null;
  rate: number | null;
  rateDate: string | null;
  /** True when the ILS side cannot be shown; the UI must print "no rate" instead of 0. */
  missingRate: boolean;
}

/**
 * A transaction/account is always shown in its original currency. The ILS side uses the date's
 * close (or today's for a balance); when the series has no close on or before that date the result is
 * explicitly missing, never a fabricated number.
 */
export function displayMoney(
  amount: number,
  currency: string,
  rates: DailyRates,
  asOf: string,
): MoneyDisplay {
  const code = currency.toUpperCase();
  if (code === "ILS")
    return {
      original: amount,
      currency: code,
      ils: amount,
      rate: 1,
      rateDate: asOf,
      missingRate: false,
    };
  const series = rates[code] ?? [];
  const rate = rateOn(series, asOf);
  const used = [...series].reverse().find((point) => point.date <= asOf)?.date ?? null;
  return {
    original: amount,
    currency: code,
    ils: rate == null ? null : Math.round(amount * rate * 100) / 100,
    rate,
    rateDate: used,
    missingRate: rate == null,
  };
}

/** A signed FX gain/loss is only real when the holding has an original cost; cash has none. */
export function fxGainLoss(
  originalCost: number | null,
  originalValue: number | null,
  rateNow: number | null,
  rateThen: number | null,
): number | null {
  if (originalCost == null || originalValue == null || rateNow == null || rateThen == null)
    return null;
  return Math.round((originalValue * rateNow - originalCost * rateThen) * 100) / 100;
}
