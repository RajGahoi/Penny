import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { israelToday } from "@/server/lib/date-utils";
import { addDaysISO } from "@/lib/insight-lifecycle";
import { setInsightState } from "@/server/db/queries/insight-state";
import { recordDecision } from "@/server/coach/decisions";
import { buildSuggestionFeed } from "@/server/insights/suggestion-feed";

export const dynamic = "force-dynamic";

export const GET = handle("suggestions", async (request: Request) => {
  const ws = getWorkspaceIdFromRequest(request);
  return NextResponse.json(await buildSuggestionFeed(ws, israelToday()));
});

const ACTIONS = ["seen", "planned", "done", "dismissed", "snoozed"] as const;
type Action = (typeof ACTIONS)[number];

/** Body: { key, action?, days? } — default keeps the old dismiss behavior. */
export const POST = handle("suggestions", async (request: Request) => {
  const ws = getWorkspaceIdFromRequest(request);
  const body = await request.json().catch(() => null);
  const key = typeof body?.key === "string" ? body.key.slice(0, 300) : "";
  if (!key) return NextResponse.json({ error: "key is required" }, { status: 400 });
  const action: Action = ACTIONS.includes(body?.action) ? body.action : "dismissed";
  if (action === "dismissed" || action === "done") {
    getDb()
      .prepare("INSERT OR IGNORE INTO dismissed_suggestions (workspace_id, key) VALUES (?, ?)")
      .run(ws, key);
  }
  if (action === "snoozed") {
    const days = Math.min(90, Math.max(1, Math.trunc(Number(body?.days ?? 7)) || 7));
    setInsightState(ws, key, "snoozed", addDaysISO(israelToday(), days));
  } else {
    setInsightState(ws, key, action);
  }
  const impact = Number(body?.expectedImpact);
  recordDecision(ws, {
    insightKey: key,
    action,
    expectedImpact: Number.isFinite(impact) ? impact : null,
    note: typeof body?.note === "string" ? body.note.slice(0, 500) : null,
  });
  return NextResponse.json({ success: true, status: action });
});
