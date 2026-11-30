import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let coach: typeof import("@/server/coach/digest");
let decisions: typeof import("@/server/coach/decisions");
let digest: typeof import("@/server/bot/digest");
let db: typeof import("@/server/db");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-coach-"));
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  db = await import("@/server/db");
  coach = await import("@/server/coach/digest");
  decisions = await import("@/server/coach/decisions");
  digest = await import("@/server/bot/digest");
});

describe("coach digest", () => {
  it("builds the Today payload from an empty workspace", async () => {
    const payload = await coach.buildCoachDigest(1, "2026-11-30", 30);
    expect(payload.today).toBe("2026-11-30");
    expect(payload.inboxCount).toBe(0);
    expect(payload.coverage?.score).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(payload.agenda)).toBe(true);
    expect(Array.isArray(payload.businessTasks)).toBe(true);
  });

  it("records a decision with its review date", () => {
    decisions.recordDecision(1, {
      insightKey: "insight:1",
      action: "done",
      expectedImpact: 100,
    });
    const row = db
      .getDb()
      .prepare("SELECT insight_key, action, expected_impact, review_at FROM decision_log")
      .get() as Record<string, unknown>;
    expect(row).toMatchObject({ insight_key: "insight:1", action: "done", expected_impact: 100 });
    expect(row.review_at).toBeTruthy();
  });

  it("stores digest settings", () => {
    const saved = digest.setDigestSettings(1, {
      daily: { enabled: false, time: "08:30" },
      weekly: { enabled: true, weekday: 3, time: "19:00" },
    });
    expect(saved.daily).toEqual({ enabled: false, time: "08:30" });
    expect(digest.getDigestSettings(1)).toEqual(saved);
  });
});
