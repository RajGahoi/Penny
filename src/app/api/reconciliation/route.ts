import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { dismissReconciliation, reconciliationItems } from "@/server/db/queries/reconciliation";

export const dynamic = "force-dynamic";

export const GET = handle("reconciliation", async (request: Request) =>
  NextResponse.json({ items: reconciliationItems(getWorkspaceIdFromRequest(request)) }),
);

export const POST = handle("reconciliation", async (request: Request) => {
  const body = (await request.json().catch(() => null)) as { key?: unknown } | null;
  if (typeof body?.key !== "string")
    return NextResponse.json({ error: "key is required" }, { status: 400 });
  const dismissed = dismissReconciliation(getWorkspaceIdFromRequest(request), body.key);
  return dismissed
    ? NextResponse.json({ dismissed: true })
    : NextResponse.json({ error: "invalid key" }, { status: 400 });
});
