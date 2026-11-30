import { fetchExternal } from "@/server/lib/fetch-external";
import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import {
  clearBot,
  getBotConfig,
  getHideAmounts,
  saveBot,
  setHideAmounts,
} from "@/server/bot/config";
import { restartBot } from "@/server/bot";
import { getDigestSettings, setDigestSettings } from "@/server/bot/digest";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { demoBlockedResponse } from "@/server/demo/guard";

export const dynamic = "force-dynamic";

/** Never returns the token itself. */
export const GET = handle("telegram", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const { token, chatId, username, code } = getBotConfig();
  return NextResponse.json({
    connected: !!token,
    linked: !!chatId,
    username,
    code: chatId ? null : code,
    hideAmounts: getHideAmounts(),
    digest: getDigestSettings(workspaceId),
  });
});

export const POST = handle("telegram", async (request: Request) => {
  // Verifying a bot calls api.telegram.org; the demo keeps every key and message local.
  const blocked = demoBlockedResponse();
  if (blocked) return blocked;

  const { token } = (await request.json().catch(() => ({}))) as { token?: unknown };
  if (typeof token !== "string" || !/^\d+:[\w-]{30,}$/.test(token.trim())) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }
  // Offline or blocked: answered below as a token that could not be checked.
  const res = await fetchExternal(`https://api.telegram.org/bot${token.trim()}/getMe`).catch(
    () => null,
  );
  const me = res?.ok
    ? ((await res.json()) as { result?: { username?: string } }).result
    : undefined;
  if (!me?.username) return NextResponse.json({ error: "rejected" }, { status: 400 });
  saveBot(token.trim(), me.username);
  await restartBot();
  return GET(request);
});

export const DELETE = handle("telegram", async (request: Request) => {
  clearBot();
  await restartBot();
  return GET(request);
});

export const PATCH = handle("telegram", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => ({}))) as {
    hideAmounts?: unknown;
    digest?: unknown;
  };
  if (body.hideAmounts === undefined && body.digest === undefined)
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (body.hideAmounts !== undefined) {
    if (typeof body.hideAmounts !== "boolean")
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    setHideAmounts(body.hideAmounts);
  }
  if (body.digest !== undefined) setDigestSettings(workspaceId, body.digest);
  return GET(request);
});
