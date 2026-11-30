import { handle, readJson } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import {
  getBankCredentials,
  getRequiresManualTwoFactor,
} from "@/server/db/queries/bank-credentials";
import { scrapeBank } from "@/server/scrapers";
import { connectOpenBanking } from "@/server/open-banking/client";
import { connectWise } from "@/server/wise/client";
import type { BankProvider } from "@/lib/types";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { demoBlockedResponse } from "@/server/demo/guard";
import { tryAcquireSync } from "@/server/sync/lock";

export const POST = handle("setup/bank/test", async (request: Request) => {
  const blocked = demoBlockedResponse();
  if (blocked) return blocked;

  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await readJson(request)) as {
    provider: string;
    credentialId?: number;
    credentials?: Record<string, string>;
  };

  const credentials =
    body.credentials ??
    (body.credentialId != null ? getBankCredentials(workspaceId, body.credentialId) : null);

  if (!credentials) {
    return NextResponse.json(
      { success: false, message: "No credentials found for this account" },
      { status: 400 },
    );
  }

  const manualTwoFactor =
    body.credentialId != null ? getRequiresManualTwoFactor(workspaceId, body.credentialId) : false;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  // A test is a real login. Two logins to one bank at the same moment can get the account flagged.
  const release = tryAcquireSync("manual");
  if (!release) {
    return NextResponse.json(
      { success: false, message: "A sync is running. Try the test again when it finishes." },
      { status: 409 },
    );
  }
  let result;
  try {
    result =
      body.provider === "openBanking"
        ? await connectOpenBanking(credentials, sevenDaysAgo)
        : body.provider === "wise"
          ? await connectWise(credentials, sevenDaysAgo)
          : await scrapeBank(
              workspaceId,
              body.provider as BankProvider,
              credentials,
              sevenDaysAgo,
              {
                manualTwoFactor,
              },
            );
  } finally {
    release();
  }

  if (!result.success) {
    return NextResponse.json({
      success: false,
      message: result.errorMessage ?? "Connection test failed",
    });
  }

  return NextResponse.json({
    success: true,
    message: "Connection successful",
    accountsFound: result.accounts.length,
  });
});
