import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/server/coach/digest", () => ({
  buildCoachDigest: vi.fn(async () => ({
    today: "2026-11-30",
    nextAction: {
      key: "insight:1",
      title: "Move cash",
      why: "It sits idle",
      impactIls: 100,
      confidence: 0.8,
      evidence: [],
      href: "/accounts",
    },
    overdue: [],
    agenda: [],
    inboxCount: 0,
    coverage: { score: 100, complete: true, domains: [], missing: [] },
    coverageGaps: [],
    businessTasks: [],
  })),
}));

let today: typeof import("@/server/bot/today");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-today-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  today = await import("@/server/bot/today");
});

describe("insight callbacks", () => {
  it("handles done, snooze, dismiss and expired buttons", async () => {
    expect((await today.insightCallback(1, "i1:d:0"))?.text).toContain("Move cash");
    expect((await today.insightCallback(1, "i1:s:0"))?.text).toContain("Move cash");
    expect((await today.insightCallback(1, "i1:x:0"))?.text).toContain("Move cash");
    expect((await today.insightCallback(1, "i1:z:0"))?.text).toContain("פג תוקף");
    expect((await today.insightCallback(1, "i1:d:1"))?.text).toContain("פג תוקף");
    expect(await today.insightCallback(1, "other:1")).toBeNull();
  });
});
