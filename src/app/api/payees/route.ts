import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import {
  addPayeeAlias,
  assignPayee,
  backfillPayees,
  createPayee,
  listPayees,
  mergePayees,
  payeeReport,
  previewPayeeMerge,
} from "@/server/db/queries/payees";

export const dynamic = "force-dynamic";

export const GET = handle("payees", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  return NextResponse.json({
    payees: listPayees(workspaceId),
    ...(from && to ? { report: payeeReport(workspaceId, from, to) } : {}),
  });
});

export const POST = handle("payees", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const action = body.action;
  const id = Number(body?.id);
  if (action === "backfill") return NextResponse.json(backfillPayees(workspaceId));
  if (action === "create" && typeof body?.name === "string") {
    const payee = createPayee(workspaceId, body.name, {
      defaultCategoryId: Number.isSafeInteger(body.defaultCategoryId)
        ? Number(body.defaultCategoryId)
        : null,
    });
    return NextResponse.json({ payee });
  }
  if (action === "alias" && Number.isSafeInteger(id) && typeof body?.pattern === "string") {
    return NextResponse.json({
      added: addPayeeAlias(workspaceId, id, body.pattern, String(body.sourceKey ?? "") || null),
    });
  }
  if (action === "assign" && Number.isSafeInteger(body?.transactionId)) {
    const payeeId = body.payeeId == null ? null : Number(body.payeeId);
    if (payeeId != null && !Number.isSafeInteger(payeeId))
      return NextResponse.json({ error: "bad payeeId" }, { status: 400 });
    return NextResponse.json({
      assigned: assignPayee(workspaceId, Number(body.transactionId), payeeId),
    });
  }
  if (action === "merge-preview" && Number.isSafeInteger(id)) {
    const preview = previewPayeeMerge(workspaceId, id, Number(body?.targetId));
    return preview
      ? NextResponse.json({ preview })
      : NextResponse.json({ error: "payee not found" }, { status: 404 });
  }
  if (action === "merge" && Number.isSafeInteger(id)) {
    const merged = mergePayees(workspaceId, id, Number(body?.targetId));
    return merged
      ? NextResponse.json(merged)
      : NextResponse.json({ error: "payee not found" }, { status: 404 });
  }
  return NextResponse.json({ error: "unknown action" }, { status: 400 });
});
