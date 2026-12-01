import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { businessDeadlines, estimateVat } from "@/server/business/vat";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/business/vat?from&to — the estimate and the next deadlines, with year and source. */
export const GET = handle("business/vat", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const q = new URL(request.url).searchParams;
  const from = ISO.test(q.get("from") ?? "") ? q.get("from")! : undefined;
  const to = ISO.test(q.get("to") ?? "") ? q.get("to")! : undefined;
  const estimate = estimateVat(workspaceId, { from, to });
  return NextResponse.json({
    estimate,
    deadlines: businessDeadlines(workspaceId),
  });
});
