import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { setFeatureEnabled } from "@/server/lib/feature-flags";
import {
  getBusinessProfile,
  isBusinessModeOn,
  parseBusinessProfile,
  setBusinessMode,
  setBusinessProfile,
} from "@/server/db/queries/business-profile";

export const dynamic = "force-dynamic";

/** GET /api/business/profile — the business profile and whether business mode is on. */
export const GET = handle("business/profile", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  return NextResponse.json({
    profile: getBusinessProfile(workspaceId),
    enabled: isBusinessModeOn(workspaceId),
  });
});

/** POST /api/business/profile — validate and save the profile; enabling is a separate switch. */
export const POST = handle("business/profile", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  if (typeof body.enabled === "boolean") {
    setBusinessMode(workspaceId, body.enabled);
    setFeatureEnabled(workspaceId, "business_mode", body.enabled);
  }
  const profile = setBusinessProfile(workspaceId, parseBusinessProfile(body.profile ?? body));
  return NextResponse.json({ profile, enabled: isBusinessModeOn(workspaceId) });
});
