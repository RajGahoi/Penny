import { goalMonthly, goalReachMonth } from "./plan";

/** Whole months from `from` to `to` (both YYYY-MM); negative when `to` is earlier. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export interface FitGoal {
  id: number;
  targetAmount: number;
  savedAmount: number;
  /** YYYY-MM */
  targetDate: string;
  /** false when the date was derived, not chosen: such a goal has no date to slip from. */
  dated?: boolean;
}

export interface GoalFit {
  id: number;
  /** Monthly saving the date needs. */
  need: number;
  /** Monthly saving left for this goal once earlier-dated goals took their share. */
  allocated: number;
  /** Month reached at the allocated pace; null when nothing is left for it. */
  reach: string | null;
  /** Months late against the target date (0 = on time); null when it is never reached at this pace. */
  slipMonths: number | null;
}

/**
 * Do the dated goals fit what the household actually saves a month? Saving goes to the goals in
 * date order, each taking what its date needs; the goals the money runs out on show how late they land.
 * shortcut: the split is fixed for the whole horizon (money freed when an early goal finishes is not
 * re-spread), so slips are an upper bound; upgrade to a month-by-month simulation if that matters.
 */
export interface GoalProbability {
  /** 0-1, normal approximation of hitting the gap with the given monthly saving. */
  probability: number;
  projected: number;
  months: number;
}

export interface GoalProbabilityInput {
  gap: number;
  monthlySaving: number;
  monthlyVolatility: number;
  months: number;
}

/** Abramowitz-Stegun 7.1.26; plenty for a 0-100% display. */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

const normalCdf = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/**
 * Plangram-style chance of hitting a goal: the gap against the expected saving over the months
 * left, with the household's own month-to-month savings volatility as the uncertainty.
 * A rough normal approximation, not a promise; volatility is bounded so one odd month cannot
 * make a goal look certain or hopeless.
 */
export function goalSuccessProbability(input: GoalProbabilityInput): GoalProbability {
  const gap = Math.max(0, input.gap);
  const months = Math.max(0, Math.trunc(input.months));
  const monthly = Math.max(0, input.monthlySaving);
  const volatility = Math.min(Math.max(0, input.monthlyVolatility), monthly * 2 + 1);
  const projected = monthly * months;
  if (gap === 0) return { probability: 1, projected, months };
  if (months === 0 || monthly === 0) return { probability: 0, projected, months };
  const variance = volatility * volatility * months;
  if (variance < 1) return { probability: projected >= gap ? 1 : 0, projected, months };
  const z = (projected - gap) / Math.sqrt(variance);
  return { probability: Math.min(1, Math.max(0, normalCdf(z))), projected, months };
}

export function goalsFit(goals: FitGoal[], monthlySaving: number, today: Date): GoalFit[] {
  let left = Math.max(0, monthlySaving);
  return goals
    .filter((g) => g.dated !== false && g.savedAmount < g.targetAmount)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.id - b.id)
    .map((g) => {
      const need = goalMonthly(g.targetAmount, g.savedAmount, g.targetDate, today);
      const allocated = Math.min(need, left);
      left -= allocated;
      const current = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
      // Fully funded and still ahead = on time (skips float noise in gap / need); otherwise project.
      const reach =
        allocated >= need && g.targetDate > current
          ? g.targetDate
          : goalReachMonth(g.targetAmount, g.savedAmount, allocated, today);
      const slipMonths = reach === null ? null : Math.max(0, monthsBetween(g.targetDate, reach));
      return { id: g.id, need, allocated, reach, slipMonths };
    });
}
