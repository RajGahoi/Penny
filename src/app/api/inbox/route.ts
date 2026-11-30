import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { countPendingInbox, listInbox } from "@/server/documents/repository";
import type { DocumentStatus } from "@/lib/documents";

export const dynamic = "force-dynamic";

const STATUSES: DocumentStatus[] = [
  "pending",
  "extracting",
  "needs_review",
  "approved",
  "rejected",
  "failed",
];

/** GET /api/inbox — proposals and their state; nothing here is applied to the ledger. */
export const GET = handle("inbox", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? 100);
  const status = url.searchParams.get("status");
  return NextResponse.json({
    documents: listInbox(workspaceId, {
      limit: Number.isFinite(limit) ? limit : 100,
      status: STATUSES.includes(status as DocumentStatus) ? (status as DocumentStatus) : undefined,
    }),
    pending: countPendingInbox(workspaceId),
  });
});
