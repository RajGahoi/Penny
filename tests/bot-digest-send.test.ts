import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let digest: typeof import("@/server/bot/digest");
let profile: typeof import("@/server/db/queries/business-profile");
let flags: typeof import("@/server/lib/feature-flags");
let workspaces: typeof import("@/server/db/queries/workspaces");
let settings: typeof import("@/server/db/queries/settings");
let business: typeof import("@/server/db/queries/business-profile");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-digest-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  digest = await import("@/server/bot/digest");
  profile = await import("@/server/db/queries/business-profile");
  flags = await import("@/server/lib/feature-flags");
  workspaces = await import("@/server/db/queries/workspaces");
  if (!workspaces.getWorkspace(2)) workspaces.createWorkspace("Business");
  if (!workspaces.getWorkspace(3)) workspaces.createWorkspace("Empty");
  settings = await import("@/server/db/queries/settings");
  business = await import("@/server/db/queries/business-profile");
  digest.setDigestSettings(1, {
    daily: { enabled: false, time: "00:00" },
    weekly: { enabled: true, weekday: 1, time: "00:00" },
  });
});

describe("scheduled digest", () => {
  it("sends a weekly business review and survives a send failure", async () => {
    profile.setBusinessProfile(2, {
      mode: "osek_murshe",
      vatRegistered: true,
      vatFrequency: "monthly",
      taxReservePct: 20,
    });
    flags.setFeatureEnabled(2, "business_mode", true);
    business.setBusinessMode(2, true);
    digest.setDigestSettings(2, {
      daily: { enabled: false, time: "00:00" },
      weekly: { enabled: true, weekday: 1, time: "00:00" },
    });
    const sendMessage = vi.fn().mockRejectedValue(new Error("network"));
    const bot = { api: { sendMessage } } as never;
    await digest.sendScheduledDigest(bot, 43, 2, new Date("2026-03-02T08:00:00Z"));
    expect(sendMessage).toHaveBeenCalled();
  });

  it("does not send an empty daily card and tolerates corrupt settings", async () => {
    settings.setWorkspaceSetting(3, "telegram_digest", "{");
    expect(digest.getDigestSettings(3).daily.enabled).toBe(true);
    const sendMessage = vi.fn().mockResolvedValue({});
    await digest.sendScheduledDigest(
      { api: { sendMessage } } as never,
      44,
      3,
      new Date("2026-11-30T10:00:00Z"),
    );
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("sends the daily card once and remembers the date", async () => {
    const sendMessage = vi.fn().mockResolvedValue({});
    const bot = { api: { sendMessage } } as never;
    const now = new Date("2026-11-30T08:00:00Z");
    await digest.sendScheduledDigest(bot, 42, 1, now);
    expect(sendMessage).toHaveBeenCalled();
    const calls = sendMessage.mock.calls.length;
    await digest.sendScheduledDigest(bot, 42, 1, now);
    expect(sendMessage.mock.calls.length).toBe(calls);
  });
});
