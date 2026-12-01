import { handle, ApiError } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import {
  currentUser,
  listUserSessions,
  revokeOtherSessions,
  revokeUserSession,
} from "@/server/lib/user-access";

export const dynamic = "force-dynamic";

export const GET = handle("access/sessions", async (request: Request) => {
  const user = currentUser(request);
  if (!user) throw new ApiError("Sign in required", 401);
  return NextResponse.json({ sessions: listUserSessions(request, user) });
});

/** Body: { id } revokes one device; { others: true } keeps only this one. */
export const DELETE = handle("access/sessions", async (request: Request) => {
  const user = currentUser(request);
  if (!user) throw new ApiError("Sign in required", 401);
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    others?: unknown;
  } | null;
  if (body?.others === true)
    return NextResponse.json({ removed: revokeOtherSessions(request, user) });
  if (typeof body?.id !== "string") throw new ApiError("id is required", 400);
  const result = revokeUserSession(request, user, body.id);
  if (!result.removed) throw new ApiError("Session not found", 404);
  return NextResponse.json(result);
});
