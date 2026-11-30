import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let ask: typeof import("@/server/bot/ask");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-ask-"));
  const db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  ask = await import("@/server/bot/ask");
});

describe("Telegram questions", () => {
  it("answers a plain question from facts or a calm fallback", async () => {
    const answer = await ask.answerForTelegram(1, "what did I spend this month?");
    expect(typeof answer).toBe("string");
    expect(answer.length).toBeGreaterThan(0);
  });

  it("finds transactions and says when there are none", async () => {
    expect(await ask.findForTelegram(1, "nothing", false)).toContain("לא נמצאו");
  });
});
