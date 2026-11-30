import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let vat: typeof import("@/server/business/vat");
let profile: typeof import("@/server/db/queries/business-profile");
let bot: typeof import("@/server/bot/business");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-vat-"));
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  vat = await import("@/server/business/vat");
  profile = await import("@/server/db/queries/business-profile");
  bot = await import("@/server/bot/business");
  profile.setBusinessProfile(1, {
    mode: "osek_murshe",
    vatRegistered: true,
    vatFrequency: "monthly",
    pricesIncludeVat: false,
    taxReservePct: 25,
    fiscalYear: 2026,
  });
});

describe("business VAT", () => {
  it("estimates the current period and lists deadlines", () => {
    const estimate = vat.estimateVat(1, { today: "2026-03-10" });
    expect(estimate.rate).toBe(0.18);
    expect(estimate.period.year).toBe(2026);
    expect(estimate.source).toMatchObject({ year: 2026 });
    expect(estimate.output.vat).toBe(0);
    expect(estimate.payable).toBe(0);

    const deadlines = vat.businessDeadlines(1, "2026-03-01", 60);
    expect(deadlines.some((deadline) => deadline.kind === "vat")).toBe(true);
    expect(deadlines.every((deadline) => deadline.year === 2026)).toBe(true);
  });

  it("turns the profile into tasks and an accountant package", () => {
    expect(vat.businessTasks(1, "2026-03-01").length).toBeGreaterThan(0);
    const pkg = vat.accountantPackage(1, "2026-03-01", "2026-03-31");
    expect(pkg.from).toBe("2026-03-01");
    expect(pkg.profile.vatRegistered).toBe(true);
    expect(pkg.documents).toEqual([]);
    expect(pkg.note).toContain("Not a filing");
  });

  it("renders the business messages", () => {
    expect(bot.vatMessage(1, false)).toContain("מע״מ");
    expect(bot.deadlinesMessage(1)).toContain("VAT report");
    expect(bot.deadlinesMessage(3)).toContain("אין מועדי");
    expect(bot.businessMonthMessage(1, false)).toContain("עסקי");
    expect(bot.accountantFile(1).buffer.length).toBeGreaterThan(0);
  });
});
