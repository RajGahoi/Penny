import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import {
  listDeletedTransactions,
  purgeDeletedTransactions,
  restoreTransaction,
} from "@/server/db/queries/transactions";

export const dynamic = "force-dynamic";

/** Trash: only rows a person deleted. Sync and import pruning never populate this list. */
export const GET = handle("trash", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  return NextResponse.json({ transactions: listDeletedTransactions(workspaceId) });
});

export const POST = handle("trash", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    id?: unknown;
  } | null;
  if (body?.action === "purge") {
    return NextResponse.json({ purged: purgeDeletedTransactions(workspaceId) });
  }
  if (body?.action !== "restore" || !Number.isSafeInteger(body.id))
    return NextResponse.json({ error: "action must be restore or purge" }, { status: 400 });
  const restored = restoreTransaction(workspaceId, Number(body.id));
  return restored
    ? NextResponse.json({ success: true })
    : NextResponse.json({ error: "not found" }, { status: 404 });
});
