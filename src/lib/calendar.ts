type CalendarKind = "bill" | "renewal" | "deadline" | "goal" | "planned" | "custom";

export interface CalendarEvent {
  id: string;
  date: string;
  endDate?: string | null;
  title: string;
  kind: CalendarKind;
  source: string;
  sourceId?: number | null;
  amount?: number | null;
  href?: string | null;
  notes?: string | null;
  confidence: number;
  asOf: string;
}

export interface CalendarRange {
  from: string;
  to: string;
}

/** Inclusive on both ends; YYYY-MM-DD strings compare correctly. */
export function eventsInRange(events: CalendarEvent[], range: CalendarRange): CalendarEvent[] {
  return events
    .filter((event) => event.date >= range.from && event.date <= range.to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
