import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let ask: typeof import("@/server/bot/ask");
let manual: typeof import("@/server/db/queries/manual-transactions");
let db: typeof import("@/server/db");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-bot-ask-"));
  db = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(db.getDb());
  manual = await import("@/server/db/queries/manual-transactions");
  ask = await import("@/server/bot/ask");
});

describe("Telegram questions", () => {
  it("answers a plain question from facts or a calm fallback", async () => {
    const answer = await ask.answerForTelegram(1, "what did I spend this month?");
    expect(typeof answer).toBe("string");
    expect(answer.length).toBeGreaterThan(0);
  });

  it("finds transactions and says when there are none", async () => {
    manual.createManualTransaction(
      db.getDb(),
      1,
      {
        kind: "expense",
        amount: 25,
        date: "2026-11-05",
        description: "Supermarket",
        account: "cash",
      },
      [],
    );
    expect(await ask.findForTelegram(1, "nothing", false)).toContain("לא נמצאו");
    expect(await ask.findForTelegram(1, "Supermarket", false)).toContain("Supermarket");
  });
});
