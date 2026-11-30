import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { buildCoachDigest } from "@/server/coach/digest";
import { israelToday } from "@/server/lib/date-utils";

export const dynamic = "force-dynamic";

/** GET /api/today — the same payload the coach uses, for the Today screen. */
export const GET = handle("today", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  return NextResponse.json(await buildCoachDigest(workspaceId, israelToday()));
});
