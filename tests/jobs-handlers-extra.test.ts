import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reclassifyBatch: vi.fn(),
  reclassifyWorkspace: vi.fn(),
  categorizeLocally: vi.fn(),
  markSyncPostProcessing: vi.fn(),
  scanImportFolder: vi.fn(),
  categorizeWithAI: vi.fn(),
  loadInsights: vi.fn(),
  buildBriefing: vi.fn(),
  briefingText: vi.fn(),
  hasBriefingDelivery: vi.fn(),
  saveBriefing: vi.fn(),
  isPipEnabled: vi.fn(),
  syncWorkspace: vi.fn(),
  runPostProcess: vi.fn(),
  tryAcquireSync: vi.fn(),
  isProviderCoolingDown: vi.fn(),
  sendPipBriefing: vi.fn(),
  sendSpendFeedback: vi.fn(),
  sendSyncAlerts: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/lib/import/reclassify", () => ({
  reclassifyBatch: mocks.reclassifyBatch,
  reclassifyWorkspace: mocks.reclassifyWorkspace,
}));
vi.mock("@/server/sync/categorize-local", () => ({ categorizeLocally: mocks.categorizeLocally }));
vi.mock("@/server/db/queries/sync-runs", () => ({
  markSyncPostProcessing: mocks.markSyncPostProcessing,
}));
vi.mock("@/server/lib/folder-import", () => ({ scanImportFolder: mocks.scanImportFolder }));
vi.mock("@/server/sync/ai-categorize", () => ({ categorizeWithAI: mocks.categorizeWithAI }));
vi.mock("@/server/insights/data", () => ({ loadInsights: mocks.loadInsights }));
vi.mock("@/server/pip/briefing", () => ({
  buildBriefing: mocks.buildBriefing,
  briefingText: mocks.briefingText,
}));
vi.mock("@/server/pip/repository", () => ({
  hasBriefingDelivery: mocks.hasBriefingDelivery,
  saveBriefing: mocks.saveBriefing,
}));
vi.mock("@/server/lib/pip-mode", () => ({ isPipEnabled: mocks.isPipEnabled }));
vi.mock("@/server/sync/orchestrator", () => ({ syncWorkspace: mocks.syncWorkspace }));
vi.mock("@/server/sync/post-process", () => ({ runPostProcess: mocks.runPostProcess }));
vi.mock("@/server/sync/lock", () => ({ tryAcquireSync: mocks.tryAcquireSync }));
vi.mock("@/server/sync/provider-health", () => ({
  isProviderCoolingDown: mocks.isProviderCoolingDown,
}));
vi.mock("@/server/bot/index", () => ({
  sendPipBriefing: mocks.sendPipBriefing,
  sendSpendFeedback: mocks.sendSpendFeedback,
  sendSyncAlerts: mocks.sendSyncAlerts,
}));

process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-handlers-extra-"));
process.env.PENNY_BACKEND_V2 = "on";

let db: Database.Database;
let registry: typeof import("@/server/jobs/registry");
const ws = 1;

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  registry = await import("@/server/jobs/registry");
  (await import("@/server/jobs/handlers/import")).registerImportJobHandlers();
  (await import("@/server/jobs/handlers/intelligence")).registerIntelligenceJobHandlers();
  (await import("@/server/jobs/handlers/pip")).registerPipJobHandlers();
  (await import("@/server/jobs/handlers/sync")).registerSyncJobHandlers();

  const runId = Number(
    db
      .prepare(
        "INSERT INTO sync_runs (workspace_id, provider, started_at, status, scrape_from_date) VALUES (?, 'leumi', '2026-01-01', 'completed', '2026-01-01')",
      )
      .run(ws).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO import_batches (workspace_id, sync_run_id, origin, status) VALUES (?, ?, 'upload', 'saved')",
  ).run(ws, runId);
});

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.reclassifyBatch.mockReturnValue({ changed: 2 });
  mocks.reclassifyWorkspace.mockReturnValue({ changed: 1 });
  mocks.categorizeLocally.mockReturnValue(3);
  mocks.scanImportFolder.mockResolvedValue({ status: "ok" });
  mocks.categorizeWithAI.mockResolvedValue({});
  mocks.loadInsights.mockReturnValue({ monthTotal: 1 });
  mocks.buildBriefing.mockReturnValue({ asOf: "2026-12-01", items: [{ title: "a" }] });
  mocks.briefingText.mockReturnValue("briefing");
  mocks.hasBriefingDelivery.mockReturnValue(false);
  mocks.isPipEnabled.mockReturnValue(true);
  mocks.syncWorkspace.mockResolvedValue({
    providers: [{ ok: true }],
    postProcessJobs: [{ syncRunId: 7, jobId: 8 }],
    added: 1,
    updated: 0,
  });
  mocks.runPostProcess.mockReturnValue({ stepsDone: ["a"], counts: { a: 1 } });
  mocks.tryAcquireSync.mockReturnValue(() => {});
  mocks.isProviderCoolingDown.mockReturnValue(false);
  mocks.sendPipBriefing.mockResolvedValue(undefined);
  mocks.sendSpendFeedback.mockResolvedValue(undefined);
  mocks.sendSyncAlerts.mockResolvedValue(undefined);
});

function context(
  type: string,
  payload: Record<string, unknown> = {},
  shadow = false,
  jobWorkspace: number | null = ws,
) {
  const saved: Record<string, unknown>[] = [];
  const emitted: [string, Record<string, unknown> | undefined][] = [];
  return {
    saved,
    emitted,
    ctx: {
      job: {
        id: 1,
        type,
        workspace_id: jobWorkspace,
        payload_json: JSON.stringify(payload),
        state_json: "{}",
        max_attempts: 3,
        shadow: shadow ? 1 : 0,
      },
      payload,
      state: {},
      shadow,
      signal: new AbortController().signal,
      saveState: (patch: Record<string, unknown>) => saved.push(patch),
      emit: (event: string, data?: Record<string, unknown>) => emitted.push([event, data]),
    } as never,
  };
}

const run = async (
  type: string,
  payload: Record<string, unknown> = {},
  shadow = false,
  jobWorkspace: number | null = ws,
) => {
  const c = context(type, payload, shadow, jobWorkspace);
  await registry.getJobHandler(type)!.run(c.ctx);
  return c;
};

describe("import and folder handlers", () => {
  it("refuses a job with no workspace", async () => {
    await expect(run("import.finalize", { batchId: 1 }, false, null)).rejects.toMatchObject({
      code: "workspace_missing",
      noRetry: true,
    });
  });

  it("runs import.finalize in shadow and normal mode, marking the sync run", async () => {
    const shadow = await run("import.finalize", { batchId: 1 }, true);
    expect(shadow.saved).toEqual([{ shadow: true, batchId: 1 }]);

    const normal = await run("import.finalize", { batchId: 1 });
    expect(normal.saved[0]).toMatchObject({ reclassified: { changed: 2 }, categorized: 3 });
    expect(mocks.markSyncPostProcessing).toHaveBeenCalled();
  });

  it("runs folder.scan in shadow and normal mode", async () => {
    const shadow = await run("folder.scan", {}, true);
    expect(shadow.saved).toEqual([{ shadow: true }]);
    const normal = await run("folder.scan");
    expect(normal.saved[0]).toMatchObject({ status: "ok" });
    expect(mocks.scanImportFolder).toHaveBeenCalled();
  });
});

describe("intelligence handlers", () => {
  it("runs reclassify.workspace in shadow and normal mode", async () => {
    expect((await run("reclassify.workspace", {}, true)).saved).toEqual([{ shadow: true }]);
    expect((await run("reclassify.workspace")).saved[0]).toEqual({ changed: 1 });
  });

  it("runs ai.categorize with and without a warning, and uses maxBatches", async () => {
    const normal = await run("ai.categorize", { maxBatches: 2 });
    expect(normal.saved[0]).toEqual({});
    expect(mocks.categorizeWithAI).toHaveBeenCalledWith(ws, 2);

    mocks.categorizeWithAI.mockResolvedValue({ warning: "slow" });
    const warned = await run("ai.categorize", {});
    expect(warned.saved[0]).toEqual({ warning: "slow" });
    expect(mocks.categorizeWithAI).toHaveBeenLastCalledWith(ws, 8);

    expect((await run("ai.categorize", {}, true)).saved).toEqual([{ shadow: true }]);
  });

  it("refreshes insights with an explicit and a default as-of date", async () => {
    const explicit = await run("intelligence.refresh", { asOf: "2026-12-01" });
    expect(explicit.saved[0]).toEqual({ asOf: "2026-12-01" });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM insight_snapshots WHERE workspace_id = ?").get(ws),
    ).toEqual({ n: 1 });

    const fallback = await run("intelligence.refresh");
    expect(fallback.saved[0]).toHaveProperty("asOf");

    expect((await run("intelligence.refresh", {}, true)).saved).toEqual([{ shadow: true }]);
  });
});

describe("pip briefing handler", () => {
  it("skips a disabled workspace and reports shadow items", async () => {
    mocks.isPipEnabled.mockReturnValue(false);
    expect((await run("pip.briefing")).saved).toEqual([{ skipped: "pip_disabled" }]);

    mocks.isPipEnabled.mockReturnValue(true);
    expect((await run("pip.briefing", {}, true)).saved).toEqual([{ shadow: true, items: 1 }]);
  });

  it("saves both locales and sends Telegram once", async () => {
    const result = await run("pip.briefing", { asOf: "2026-12-01" });
    expect(result.saved[0]).toEqual({ items: 1, asOf: "2026-12-01" });
    expect(mocks.saveBriefing).toHaveBeenCalledTimes(3);
    expect(mocks.sendPipBriefing).toHaveBeenCalledWith(ws, "briefing");

    mocks.hasBriefingDelivery.mockReturnValue(true);
    await run("pip.briefing", { channel: "telegram" });
    expect(mocks.sendPipBriefing).toHaveBeenCalledTimes(1);
  });

  it("keeps the briefing when Telegram fails", async () => {
    mocks.sendPipBriefing.mockRejectedValueOnce(new Error("telegram down"));
    await expect(run("pip.briefing", { channel: "telegram" })).resolves.toBeDefined();
  });
});

describe("sync handlers", () => {
  it("skips a provider in cooldown and refuses a busy lock", async () => {
    mocks.isProviderCoolingDown.mockReturnValue(true);
    const cooled = await run("sync.run", { credentialId: 3 });
    expect(cooled.emitted[0][0]).toBe("provider-skipped");

    mocks.isProviderCoolingDown.mockReturnValue(false);
    mocks.tryAcquireSync.mockReturnValue(null);
    await expect(run("sync.run", {})).rejects.toMatchObject({ code: "sync_busy" });
  });

  it("runs a sync, records the summary and sends alerts", async () => {
    const result = await run("sync.run", { credentialId: 3 });
    expect(result.saved[0]).toMatchObject({
      syncRunIds: [7],
      postProcessJobIds: [8],
      added: 1,
      updated: 0,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.sendSpendFeedback).toHaveBeenCalled();
    expect(mocks.sendSyncAlerts).toHaveBeenCalled();
  });

  it("turns a failed provider into a non-retryable job error", async () => {
    mocks.syncWorkspace.mockResolvedValue({
      providers: [{ ok: false, errorCode: "auth", retryable: true, errorMessage: "login" }],
      postProcessJobs: [],
      added: 0,
      updated: 0,
    });
    await expect(run("sync.run", {})).rejects.toMatchObject({
      code: "auth",
      noRetry: true,
      message: "login",
    });
  });

  it("runs post-process and saves its steps", async () => {
    const result = await run("sync.post_process", { syncRunId: 7 });
    expect(result.saved[0]).toMatchObject({ stepsDone: ["a"], counts: { a: 1 } });
  });
});
