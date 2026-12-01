import { NextResponse } from "next/server";
import { handle } from "@/server/lib/api-error";
import { getBankCredentialMeta, getBankCredentials } from "@/server/db/queries/bank-credentials";
import { createSyncRun, failSyncRun } from "@/server/db/queries/sync-runs";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { demoBlockedResponse } from "@/server/demo/guard";
import { redactError } from "@/server/lib/redact";
import { tryAcquireSync } from "@/server/sync/lock";
import { storeScrapeResult } from "@/server/sync/orchestrator";
import {
  WiseClient,
  accountNamer,
  loadRates,
  rowsToAccounts,
  statementProfile,
} from "@/server/wise/client";
import { readStatementTable } from "@/lib/file-import";
import { readBoundedFormData } from "@/server/lib/import/request";
import { parseWiseStatement } from "@/lib/wise-statement";

const MAX_FILE = 1024 * 1024;

/** `code` is for the UI to word; `error` is the English detail. */
const fail = (error: string, status = 400, code?: string) =>
  NextResponse.json({ error, ...(code ? { code } : {}) }, { status });

/**
 * Imports a Wise statement file (CSV or Excel) into a Wise connection. Rows keep their own
 * currency and are converted to shekels with Wise's daily rate, the same as the sync.
 */
export const POST = handle(
  "integrations/[id]/wise-statement",
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const blocked = demoBlockedResponse();
    if (blocked) return blocked;

    const workspaceId = getWorkspaceIdFromRequest(request);
    const credentialId = Number((await params).id);
    if (!Number.isInteger(credentialId) || credentialId <= 0) return fail("invalid id");
    const meta = getBankCredentialMeta(workspaceId, credentialId);
    if (!meta || meta.provider !== "wise") return fail("not a Wise connection", 404);
    const credentials = getBankCredentials(workspaceId, credentialId);
    if (!credentials) return fail("no credentials for this connection", 404);

    const form = await readBoundedFormData(request, MAX_FILE + 256 * 1024);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return fail("a file is required");
    if (file.size > MAX_FILE) return fail("file is too large", 413);

    let statement;
    try {
      statement = parseWiseStatement(
        await readStatementTable(new Uint8Array(await file.arrayBuffer()), file.name),
      );
    } catch {
      return fail("This file is not a Wise statement.", 400, "not-wise");
    }
    if (!statement) return fail("This file is not a Wise statement.", 400, "not-wise");
    if (statement.rows.length === 0)
      return fail("The statement has no transactions to import.", 400, "no-rows");

    const release = tryAcquireSync("manual");
    if (!release) return fail("A sync is already running.", 409, "sync-running");
    const days = statement.rows.map((r) => r.date).sort();
    const from = new Date(`${days[0]}T00:00:00Z`);
    let syncRunId: number | null = null;
    try {
      const client = new WiseClient(credentials.apiToken);
      // Same account names as the sync (a business profile's carry its id), so rows land beside its balance.
      const profile = await statementProfile(client);
      const rates = await loadRates(
        client,
        statement.rows.map((r) => r.currency),
        from,
        new Date(),
      );
      const byAccount = rowsToAccounts(statement.rows, rates, accountNamer(profile));
      syncRunId = createSyncRun(workspaceId, "wise", credentialId, days[0]);
      const { added, updated } = storeScrapeResult(
        workspaceId,
        "wise",
        credentialId,
        syncRunId,
        {
          success: true,
          accounts: [...byAccount].map(([accountNumber, transactions]) => ({
            accountNumber,
            transactions,
          })),
        },
        from,
        { prunePending: false },
      );
      return NextResponse.json({
        format: statement.format,
        rows: statement.rows.length,
        skipped: statement.skipped,
        added,
        updated,
        // Every row not newly added was already stored: matched, refreshed, or seen via the feed.
        duplicates: statement.rows.length - added,
      });
    } catch (err) {
      const message = redactError(err);
      if (syncRunId != null) failSyncRun(syncRunId, message);
      console.error("[wise] statement import failed:", message);
      return fail(message, 502);
    } finally {
      release();
    }
  },
);
