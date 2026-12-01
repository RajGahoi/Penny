import { addDays, dayDiff, monthDay } from "./balance-forecast";

/**
 * The household's own month: it starts on the plan's monthStartDay (salary or card-bill day), not
 * on the 1st. Budgets, recaps and the bot read this one range, so the same month means the same
 * dates everywhere.
 */
export interface BudgetMonth {
  /** YYYY-MM of the calendar month the period starts in. */
  key: string;
  from: string;
  to: string;
}

const clampDay = (day: number) => Math.max(1, Math.min(28, Math.trunc(Number(day)) || 1));
const pad = (n: number) => String(n).padStart(2, "0");

export function shiftBudgetMonthKey(key: string, offset: number): string {
  const [year, month] = key.split("-").map(Number);
  const index = year * 12 + (month - 1) + offset;
  return `${Math.floor(index / 12)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}

/** The period that starts in the calendar month `key`. */
export function budgetMonthByKey(startDay: number, key: string): BudgetMonth {
  const day = clampDay(startDay);
  const [year, month] = key.split("-").map(Number);
  const from = monthDay(year, month - 1, day);
  const next = monthDay(year, month, day);
  return { key: `${year}-${pad(month)}`, from, to: addDays(next, -1) };
}

/** The period containing `today`, shifted back `offset` periods (0 = current). */
export function budgetMonthRange(startDay: number, today: string, offset = 0): BudgetMonth {
  const day = clampDay(startDay);
  const [year, month, date] = today.split("-").map(Number);
  let index = year * 12 + (month - 1);
  if (date < day) index -= 1;
  index += offset;
  const key = `${Math.floor(index / 12)}-${pad((((index % 12) + 12) % 12) + 1)}`;
  return budgetMonthByKey(day, key);
}

/** How much of the period has passed, 0..100. A period that has not started reads 0. */
export function elapsedPercent(today: string, from: string, to: string): number {
  if (today <= from) return 0;
  if (today >= to) return 100;
  const total = dayDiff(from, to) + 1;
  const done = dayDiff(from, today) + 1;
  return Math.min(100, Math.max(0, (done / total) * 100));
}

/** Whole days still left in the period, today included. */
export function daysLeft(today: string, to: string): number {
  return Math.max(0, dayDiff(today, to) + 1);
}

export interface BudgetLineView {
  categoryId: number;
  name: string;
  base: number;
  carryIn: number;
  moves: number;
  budget: number;
  rollover: RolloverRule;
  /** Optional sinking-fund target for this line. */
  goalAmount?: number | null;
  goalDue?: string | null;
}

export interface BudgetPeriodView {
  period: BudgetMonth;
  startDay: number;
  planned: number;
  spent: number;
  leftover: number;
  /** Income in the period, excluding internal transfers and loan drawdowns. */
  income?: number;
  /** Income minus the lines' base amounts; negative is shown in red and does not block assigning. */
  readyToAssign?: number;
}

export interface BudgetHistoryView extends BudgetPeriodView {
  carryIn: number;
  closed: boolean;
}

export interface BudgetPeriodPayload {
  view: BudgetPeriodView;
  lines: BudgetLineView[];
  history: BudgetHistoryView[];
}

export const ROLLOVER_RULES = ["none", "positive", "negative", "both"] as const;
export type RolloverRule = (typeof ROLLOVER_RULES)[number];

export const isRolloverRule = (value: unknown): value is RolloverRule =>
  typeof value === "string" && (ROLLOVER_RULES as readonly string[]).includes(value);

/**
 * What carries into the next period. Capped at one period's budget in each direction, so a single
 * mistake cannot blow up or fully fund the next month.
 */
export function carryAmount(rule: RolloverRule, leftover: number, base: number): number {
  if (rule === "none" || base <= 0 || !Number.isFinite(leftover)) return 0;
  const value =
    rule === "positive"
      ? Math.max(0, leftover)
      : rule === "negative"
        ? Math.min(0, leftover)
        : leftover;
  const capped = Math.max(-base, Math.min(base, value));
  return Math.round(capped * 100) / 100;
}

/** The effective budget for a category in a period: its base, what carried in, and any moves. */
export function effectiveBudget(base: number, carryIn: number, moves = 0): number {
  return Math.max(0, Math.round((base + carryIn + moves) * 100) / 100);
}

// ---- Budget schedules (099/4?) -------------------------------------------
// A household can budget by its salary month, by week or by half-month. Period keys stay strings;
// budget_periods.from/to remain the source of the dates, so no foreign key depends on the key format.

const BUDGET_SCHEDULE_KINDS = ["monthly", "weekly", "biweekly", "semimonthly"] as const;
type BudgetScheduleKind = (typeof BUDGET_SCHEDULE_KINDS)[number];

export interface BudgetSchedule {
  kind: BudgetScheduleKind;
  /** Monthly and semi-monthly first day (clamped to 1-28); ignored for weekly periods. */
  anchorDay: number;
  /** 0 = Sunday - 6 = Saturday, for weekly and biweekly periods. */
  weekStart: number;
}

export interface BudgetSchedulePeriod {
  key: string;
  from: string;
  to: string;
}

const ISO_DAY = 86_400_000;

export function normalizeBudgetSchedule(input: unknown, monthStartDay = 1): BudgetSchedule {
  const record = (input ?? {}) as Partial<BudgetSchedule>;
  const kind = BUDGET_SCHEDULE_KINDS.includes(record.kind as BudgetScheduleKind)
    ? (record.kind as BudgetScheduleKind)
    : "monthly";
  return {
    kind,
    anchorDay: clampDay(record.anchorDay ?? monthStartDay),
    weekStart:
      Number.isInteger(record.weekStart) && record.weekStart! >= 0 && record.weekStart! <= 6
        ? record.weekStart!
        : 0,
  };
}

/** The schedule of a plan; an old plan with only monthStartDay keeps its monthly boundary. */
export function budgetScheduleOf(
  plan: { budgetSchedule?: unknown; monthStartDay?: number } | null | undefined,
): BudgetSchedule {
  return normalizeBudgetSchedule(plan?.budgetSchedule, plan?.monthStartDay ?? 1);
}

function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isoWeek(date: string): { year: number; week: number } {
  const [y, m, d] = date.split("-").map(Number);
  const instant = new Date(Date.UTC(y, m - 1, d));
  const dayNumber = (instant.getUTCDay() + 6) % 7; // Monday = 0
  instant.setUTCDate(instant.getUTCDate() - dayNumber + 3); // Thursday of this ISO week
  const firstThursday = new Date(Date.UTC(instant.getUTCFullYear(), 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDay + 3);
  return {
    year: instant.getUTCFullYear(),
    week: 1 + Math.round((instant.getTime() - firstThursday.getTime()) / (7 * ISO_DAY)),
  };
}

const weekKey = (start: string): string => {
  const { year, week } = isoWeek(start);
  return `${year}-W${String(week).padStart(2, "0")}`;
};

function periodForDate(
  schedule: BudgetSchedule,
  today: string,
  offset: number,
): BudgetSchedulePeriod {
  if (schedule.kind === "monthly") {
    const range = budgetMonthRange(schedule.anchorDay, today, offset);
    return { key: range.key, from: range.from, to: range.to };
  }
  if (schedule.kind === "weekly" || schedule.kind === "biweekly") {
    const start = addDays(
      today,
      -((weekday(today) - schedule.weekStart + 7) % 7) +
        offset * (schedule.kind === "weekly" ? 7 : 14),
    );
    const aligned =
      schedule.kind === "biweekly" &&
      Math.floor(Date.parse(`${start}T00:00:00Z`) / (7 * ISO_DAY)) % 2 !== 0
        ? addDays(start, -7)
        : start;
    const end = addDays(aligned, schedule.kind === "weekly" ? 6 : 13);
    const prefix = schedule.kind === "weekly" ? "W:" : "B:";
    return { key: `${prefix}${weekKey(aligned)}`, from: aligned, to: end };
  }
  // Semi-monthly: A is anchorDay..anchorDay+13, B is anchorDay+14..end of month.
  const [y, m, d] = today.split("-").map(Number);
  const split = schedule.anchorDay + 14;
  const half = d < split ? 0 : 1;
  const index = (y * 12 + (m - 1)) * 2 + half + offset;
  const monthIndex = Math.floor(index / 2);
  const year = Math.floor(monthIndex / 12);
  const month0 = ((monthIndex % 12) + 12) % 12;
  const part = ((index % 2) + 2) % 2;
  const from =
    part === 0 ? monthDay(year, month0, schedule.anchorDay) : monthDay(year, month0, split);
  const to =
    part === 0
      ? addDays(monthDay(year, month0, split), -1)
      : addDays(monthDay(year, month0 + 1, schedule.anchorDay), -1);
  return {
    key: `S:${year}-${String(month0 + 1).padStart(2, "0")}-${part === 0 ? "A" : "B"}`,
    from,
    to,
  };
}

/** The period containing `today`, shifted by whole periods (0 = current). */
export function budgetSchedulePeriod(
  schedule: BudgetSchedule,
  today: string,
  offset = 0,
): BudgetSchedulePeriod {
  return periodForDate(normalizeBudgetSchedule(schedule), today, offset);
}

/** The next `count` periods starting at the current one, for assigning ahead. */
export function budgetSchedulePeriods(
  schedule: BudgetSchedule,
  today: string,
  count = 12,
): BudgetSchedulePeriod[] {
  return Array.from({ length: count }, (_, i) => budgetSchedulePeriod(schedule, today, i));
}

/**
 * Ready to Assign = income in the period minus the lines' base amounts. Carry-in is deliberately
 * excluded: it is last period's money already assigned, not new income. A negative value is shown
 * in red and does not block assigning.
 */
export function readyToAssign(income: number, lines: { base: number; carryIn?: number }[]): number {
  const assigned = lines.reduce((sum, line) => sum + line.base, 0);
  return Math.round((income - assigned) * 100) / 100;
}
