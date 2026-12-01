import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { israelToday } from "@/server/lib/date-utils";
import { netWorthReport } from "@/server/db/queries/reports";

export const dynamic = "force-dynamic";

export const GET = handle("reports/net-worth-drivers", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const months = Math.min(
    Math.max(Math.trunc(Number(new URL(request.url).searchParams.get("months") ?? "12")) || 12, 1),
    36,
  );
  return NextResponse.json(netWorthReport(workspaceId, israelToday(), months));
});
