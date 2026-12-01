/** Compound a portfolio with end-of-month contributions; return in ILS, never a forecast promise. */
export interface ProjectionInput {
  currentValue: number;
  monthlyContribution: number;
  annualReturnPct: number;
  years: number;
}

interface ProjectionPoint {
  year: number;
  value: number;
  contributed: number;
  growth: number;
}

export interface ProjectionResult {
  points: ProjectionPoint[];
  finalValue: number;
  contributed: number;
  growth: number;
}

export function projectPortfolio(input: ProjectionInput): ProjectionResult {
  const years = Math.min(60, Math.max(0, Math.trunc(input.years)));
  const current = Math.max(0, input.currentValue);
  const monthly = Math.max(0, input.monthlyContribution);
  const annual = input.annualReturnPct / 100;
  const monthlyRate = annual === -1 ? -1 : Math.pow(1 + annual, 1 / 12) - 1;
  let value = current;
  let contributed = current;
  const points: ProjectionPoint[] = [{ year: 0, value, contributed, growth: 0 }];
  for (let month = 1; month <= years * 12; month++) {
    value = value * (1 + monthlyRate) + monthly;
    contributed += monthly;
    if (month % 12 === 0) {
      points.push({
        year: month / 12,
        value: Math.round(value * 100) / 100,
        contributed: Math.round(contributed * 100) / 100,
        growth: Math.round((value - contributed) * 100) / 100,
      });
    }
  }
  const finalValue = Math.round(value * 100) / 100;
  return {
    points,
    finalValue,
    contributed: Math.round(contributed * 100) / 100,
    growth: Math.round((finalValue - contributed) * 100) / 100,
  };
}
