import { beforeAll, describe, expect, it, vi } from "vitest";

// L3: the sync orchestrator's durable path. A successful scrape must be persisted, a post-process
// job enqueued, and the workspace summary must carry that job so the manual SSE route can execute
// it inline. The bank adapter is stubbed; nothing reaches an institution.
const scrapeBankMock = vi.hoisted(() => vi.fn());

vi.mock("@/server/scrapers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/scrapers")>();
  return { ...actual, scrapeBank: scrapeBankMock };
});

let getDb: typeof import("@/server/db").getDb;
let syncWorkspace: typeof import("@/server/sync/orchestrator").syncWorkspace;
let saveBankCredentials: typeof import("@/server/db/queries/bank-credentials").saveBankCredentials;

beforeAll(async () => {
  ({ getDb } = await import("@/server/db"));
  ({ syncWorkspace } = await import("@/server/sync/orchestrator"));
  ({ saveBankCredentials } = await import("@/server/db/queries/bank-credentials"));
});

describe("syncWorkspace in durable mode", () => {
  it("stores a successful scrape and returns the post-process job", async () => {
    const db = getDb();
    const ws = (db.prepare("SELECT id FROM workspaces ORDER BY id LIMIT 1").get() as { id: number })
      .id;
    db.exec(
      "DELETE FROM transactions; DELETE FROM sync_runs; DELETE FROM jobs; DELETE FROM bank_credentials;",
    );
    saveBankCredentials(ws, "leumi", { username: "u", password: "p" }, { label: "Coverage" });

    scrapeBankMock.mockResolvedValue({
      success: true,
      accounts: [
        {
          accountNumber: "1001",
          balance: 1000,
          transactions: [
            {
              type: "normal",
              identifier: "coverage-1",
              date: "2026-01-15",
              processedDate: "2026-01-15",
              originalAmount: -10,
              originalCurrency: "ILS",
              chargedAmount: -10,
              chargedCurrency: "ILS",
              description: "Coverage Shop",
              status: "completed",
            },
          ],
        },
      ],
    });

    const events: string[] = [];
    const summary = await syncWorkspace(ws, undefined, (event) => events.push(event), true, {
      mode: "enqueue",
    });

    expect(events).toContain("plan");
    expect(events).toContain("provider-start");
    expect(events).toContain("provider-done");
    expect(summary.providers).toHaveLength(1);
    expect(summary.providers[0]).toMatchObject({ provider: "leumi", ok: true, added: 1 });
    expect(summary.postProcessJobs).toHaveLength(1);
    expect(summary.postProcessJobs[0].syncRunId).toBeGreaterThan(0);
    expect(summary.postProcessJobs[0].jobId).toBeGreaterThan(0);
    expect(scrapeBankMock).toHaveBeenCalledTimes(1);
  });
});
