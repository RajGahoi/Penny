import "server-only";

import { buildSuggestionFeed } from "@/server/insights/suggestion-feed";
import { countPendingInbox } from "@/server/documents/repository";
import { getCalendar } from "@/server/calendar/calendar";
import { businessTasks, type BusinessTask } from "@/server/business/vat";
import { isBusinessModeOn } from "@/server/db/queries/business-profile";
import { isFeatureEnabled } from "@/server/lib/feature-flags";
import { addDays } from "@/lib/dates";
import { israelToday } from "@/server/lib/date-utils";
import type { CalendarEvent } from "@/lib/calendar";
import type { CoverageScore } from "@/lib/coverage";
import type { InsightDraft } from "@/lib/insight-evidence";

interface CoachNextAction {
  key: string;
  title: string;
  why: string;
  impactIls: number | null;
  confidence: number;
  evidence: InsightDraft["evidence"];
  href: string | null;
}

export interface CoachDigest {
  today: string;
  nextAction: CoachNextAction | null;
  overdue: CalendarEvent[];
  agenda: CalendarEvent[];
  inboxCount: number;
  coverage: CoverageScore | null;
  coverageGaps: string[];
  businessTasks: BusinessTask[];
}

function nextActionOf(insight: InsightDraft | undefined): CoachNextAction | null {
  if (!insight) return null;
  return {
    key: insight.dedupeKey,
    title: insight.title,
    why: insight.why,
    impactIls: insight.impactIls ?? null,
    confidence: insight.confidence,
    evidence: insight.evidence,
    href: insight.action?.href ?? null,
  };
}

/** One payload for the Today screen, Telegram and tests; the caps live where it is delivered. */
export async function buildCoachDigest(
  workspaceId: number,
  today = israelToday(),
  horizonDays = 30,
): Promise<CoachDigest> {
  const [suggestions, inboxCount, businessOn] = await Promise.all([
    buildSuggestionFeed(workspaceId, today),
    Promise.resolve(countPendingInbox(workspaceId)),
    Promise.resolve(isBusinessModeOn(workspaceId)),
  ]);
  const agenda = getCalendar(workspaceId, today, addDays(today, horizonDays), today);
  const overdue = getCalendar(workspaceId, addDays(today, -30), today, today).filter(
    (event) => event.date < today,
  );
  return {
    today,
    nextAction: nextActionOf(suggestions.insights[0]),
    overdue,
    agenda,
    inboxCount,
    coverage: suggestions.coverage ?? null,
    coverageGaps: suggestions.coverage?.missing ?? [],
    businessTasks:
      businessOn && isFeatureEnabled(workspaceId, "business_mode")
        ? businessTasks(workspaceId, today)
        : [],
  };
}
