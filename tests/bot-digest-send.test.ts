import { beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let digest: typeof import("@/server/bot/digest");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-digest-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  digest = await import("@/server/bot/digest");
  digest.setDigestSettings(1, {
    daily: { enabled: false, time: "00:00" },
    weekly: { enabled: true, weekday: 1, time: "00:00" },
  });
});

describe("scheduled digest", () => {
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
