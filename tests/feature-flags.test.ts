import { afterEach, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let flags: typeof import("@/server/lib/feature-flags");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-flags-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  flags = await import("@/server/lib/feature-flags");
});

afterEach(() => {
  delete process.env.PENNY_FLAG_BUSINESS;
  delete process.env.PENNY_AUTOPILOT;
});

describe("feature flags", () => {
  it("defaults to inbox and coach, leaves business off", () => {
    expect(flags.isFeatureEnabled(1, "autopilot_inbox")).toBe(true);
    expect(flags.isFeatureEnabled(1, "autopilot_coach")).toBe(true);
    expect(flags.isFeatureEnabled(1, "business_mode")).toBe(false);
  });

  it("lets the environment and the workspace override it", () => {
    process.env.PENNY_FLAG_BUSINESS = "1";
    expect(flags.isFeatureEnabled(1, "business_mode")).toBe(true);
    flags.setFeatureEnabled(1, "business_mode", false);
    expect(flags.isFeatureEnabled(1, "business_mode")).toBe(false);
  });

  it("keeps the Today landing opt-in", () => {
    expect(flags.isAutopilotEnabled()).toBe(false);
    process.env.PENNY_AUTOPILOT = "1";
    expect(flags.isAutopilotEnabled()).toBe(true);
    process.env.PENNY_AUTOPILOT = "true";
    expect(flags.isAutopilotEnabled()).toBe(true);
  });
});
