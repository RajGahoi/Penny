import "server-only";

import { redact } from "@/server/lib/redact";
import type { ScrapeResult } from "@/server/scrapers/types";
import { ShavveClient, ShavveError } from "./client";

/**
 * Shavve's public MCP returns summaries, not the raw account/transaction stream. Until it exposes
 * raw accounts, connecting is allowed for the summary card but the transaction sync must say so
 * instead of pretending it wrote rows.
 */
export async function connectShavve(
  _workspaceId: number,
  credentials: Record<string, string>,
  _startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  try {
    const client = new ShavveClient(
      { endpoint: credentials.endpoint ?? "", apiToken: credentials.apiToken ?? "" },
      fetchImpl,
    );
    await client.netWorth();
    return {
      success: false,
      accounts: [],
      errorMessage:
        "Shavve currently provides summaries only, not raw accounts or transactions. Use a file import for transactions.",
    };
  } catch (error) {
    if (error instanceof ShavveError)
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    const message = redact(error instanceof Error ? error.message : String(error));
    return { success: false, accounts: [], errorMessage: message };
  }
}
