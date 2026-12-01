import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let commands: typeof import("@/server/bot/commands");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-cmd-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  commands = await import("@/server/bot/commands");
});

const cfg = { chatId: 1, billingDay: 15, hideAmounts: true };
const deps = {
  workspaceId: 1,
  today: "2026-11-30",
  runSync: async () => "ok",
};

describe("autopilot bot commands", () => {
  it("answers the new tabs and business commands", async () => {
    for (const command of [
      "/today",
      "/agenda",
      "/coverage",
      "/inbox",
      "/more",
      "/vat",
      "/deadlines",
      "/business",
      "/accountant",
    ]) {
      const out = await commands.handleCommand(command, 1, cfg, deps);
      expect(typeof out).toBe("string");
      expect(out).toBeTruthy();
    }
  });

  it("answers ask and find with a useful fallback", async () => {
    expect(await commands.handleCommand("/ask", 1, cfg, deps)).toContain("/ask");
    expect(await commands.handleCommand("/ask how much did I spend", 1, cfg, deps)).toBeTruthy();
    expect(await commands.handleCommand("/find", 1, cfg, deps)).toContain("/find");
    expect(await commands.handleCommand("/find nothing", 1, cfg, deps)).toContain("לא נמצאו");
  });

  it("keeps the old commands reachable from More", async () => {
    expect(await commands.handleCommand("/month", 1, cfg, deps)).toBeTruthy();
    expect(await commands.handleCommand("/short", 1, cfg, deps)).toBeTruthy();
  });
});
