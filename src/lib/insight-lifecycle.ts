import { addDays } from "./dates";

export type InsightStatus = "seen" | "planned" | "done" | "dismissed" | "snoozed";

export interface InsightState {
  status: InsightStatus;
  snoozedUntil: string | null;
}

/** A done/dismissed insight is gone for good; a snoozed one returns after its date. */
export function isInsightSuppressed(state: InsightState | undefined, today: string): boolean {
  if (!state) return false;
  if (state.status === "done" || state.status === "dismissed") return true;
  if (state.status === "snoozed") return Boolean(state.snoozedUntil && state.snoozedUntil > today);
  return false;
}

/** ISO date math that keeps the calendar day stable across DST. */
export function addDaysISO(date: string, days: number): string {
  return addDays(date, Math.trunc(days));
}
