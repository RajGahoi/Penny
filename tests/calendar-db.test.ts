import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let calendar: typeof import("@/server/calendar/calendar");
let reminders: typeof import("@/server/calendar/reminders");
let periodic: typeof import("@/server/db/queries/periodic");
let plan: typeof import("@/server/db/queries/plan");
let planned: typeof import("@/server/db/queries/planned");
let insurance: typeof import("@/server/db/queries/insurance");

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-cal-"));
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  calendar = await import("@/server/calendar/calendar");
  reminders = await import("@/server/calendar/reminders");
  periodic = await import("@/server/db/queries/periodic");
  plan = await import("@/server/db/queries/plan");
  planned = await import("@/server/db/queries/planned");
  insurance = await import("@/server/db/queries/insurance");
});

describe("calendar with a database", () => {
  it("merges a custom reminder with derived tax deadlines", () => {
    periodic.upsertPeriodic(1, {
      name: "Internet",
      amount: 100,
      everyMonths: 1,
      nextDue: "2026-04",
      savedSoFar: 0,
      autoKey: null,
    });
    plan.upsertGoal(1, {
      name: "Trip",
      targetAmount: 5000,
      targetDate: "2026-05",
      savedAmount: 100,
    });
    planned.upsertPlanned(1, {
      description: "Laptop",
      amount: 3000,
      date: "2026-06-01",
      account: null,
      installments: 1,
      matchPattern: null,
      categoryId: null,
      owner: null,
      notes: null,
    });
    insurance.upsertInsurancePolicy(1, {
      name: "Life",
      kind: "life",
      provider: null,
      monthlyPremium: 80,
      renewalMonth: "2026-07",
      insured: null,
      policyNumber: null,
      paymentAccount: null,
      matchPattern: null,
      startDate: null,
      endDate: null,
      coverage: null,
      deductible: null,
      agentName: null,
      agentPhone: null,
      notes: null,
      archived: false,
    });
    const id = reminders.addReminder(1, { title: "Renew", date: "2026-04-01" });
    const events = calendar.getCalendar(1, "2026-01-01", "2026-12-31", "2026-01-01");
    expect(events.some((event) => event.title === "Renew" && event.sourceId === id)).toBe(true);
    expect(events.some((event) => event.source === "tax_pack")).toBe(true);
    expect(events.some((event) => event.source === "periodic" && event.date === "2026-04-01")).toBe(
      true,
    );
    expect(events.some((event) => event.source === "goal" && event.date === "2026-05-01")).toBe(
      true,
    );
    expect(events.some((event) => event.source === "planned")).toBe(true);
    expect(events.some((event) => event.source === "insurance")).toBe(true);
    expect(reminders.deleteReminder(1, id)).toBe(true);
    expect(
      calendar
        .getCalendar(1, "2026-01-01", "2026-12-31", "2026-01-01")
        .some((event) => event.source === "calendar_reminders" && event.sourceId === id),
    ).toBe(false);
  });

  it("rejects invalid reminders", () => {
    expect(() => reminders.addReminder(1, { title: "", date: "2026-04-01" })).toThrow();
    expect(() => reminders.addReminder(1, { title: "x", date: "2026-02-30" })).toThrow();
  });
});
