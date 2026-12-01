import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import {
  createPriceAlert,
  deletePriceAlert,
  listPriceAlerts,
} from "@/server/db/queries/price-alerts";

export const dynamic = "force-dynamic";

export const GET = handle("alerts", async (request: Request) =>
  NextResponse.json({ alerts: listPriceAlerts(getWorkspaceIdFromRequest(request)) }),
);

export const POST = handle("alerts", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as {
    symbol?: unknown;
    direction?: unknown;
    price?: unknown;
  } | null;
  if (typeof body?.symbol !== "string" || typeof body?.direction !== "string")
    return NextResponse.json({ error: "symbol and direction are required" }, { status: 400 });
  const direction =
    body.direction === "above" ? "above" : body.direction === "below" ? "below" : null;
  const alert = direction
    ? createPriceAlert(workspaceId, body.symbol, direction, Number(body.price))
    : null;
  return alert
    ? NextResponse.json({ alert }, { status: 201 })
    : NextResponse.json({ error: "invalid alert" }, { status: 400 });
});

export const DELETE = handle("alerts", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = Number(body?.id);
  if (!Number.isSafeInteger(id))
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  return deletePriceAlert(workspaceId, id)
    ? NextResponse.json({ deleted: true })
    : NextResponse.json({ error: "not found" }, { status: 404 });
});
