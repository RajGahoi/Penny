import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { trackerSpend, type TrackerDimension } from "@/server/db/queries/tracker-spend";

const DIMENSIONS = new Set<TrackerDimension>(["category", "tag", "account", "payee"]);

export const dynamic = "force-dynamic";

export const GET = handle("trackers/spend", async (request: Request) => {
  const url = new URL(request.url);
  const dimension = url.searchParams.get("dimension") as TrackerDimension | null;
  const target = url.searchParams.get("target") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!dimension || !DIMENSIONS.has(dimension))
    return NextResponse.json({ error: "unknown dimension" }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to))
    return NextResponse.json({ error: "from and to are required" }, { status: 400 });
  const workspaceId = getWorkspaceIdFromRequest(request);
  return NextResponse.json({
    spent: trackerSpend(workspaceId, from, to, dimension, target),
  });
});
