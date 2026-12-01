import { describe, expect, it } from "vitest";
import {
  budgetScheduleOf,
  budgetSchedulePeriod,
  budgetSchedulePeriods,
  normalizeBudgetSchedule,
  readyToAssign,
  type BudgetSchedule,
} from "@/lib/finance-period";

const monthly = (anchorDay: number): BudgetSchedule => ({
  kind: "monthly",
  anchorDay,
  weekStart: 0,
});
const weekly: BudgetSchedule = { kind: "weekly", anchorDay: 1, weekStart: 0 };
const biweekly: BudgetSchedule = { kind: "biweekly", anchorDay: 1, weekStart: 0 };
const semimonthly: BudgetSchedule = { kind: "semimonthly", anchorDay: 1, weekStart: 0 };

describe("monthly budget schedule", () => {
  it("uses the plan's month boundary, including month end and a year change", () => {
    expect(budgetSchedulePeriod(monthly(25), "2026-02-26")).toEqual({
      key: "2026-02",
      from: "2026-02-25",
      to: "2026-03-24",
    });
    expect(budgetSchedulePeriod(monthly(25), "2026-12-31")).toEqual({
      key: "2026-12",
      from: "2026-12-25",
      to: "2027-01-24",
    });
    expect(budgetSchedulePeriod(monthly(25), "2026-02-24", -1)).toEqual({
      key: "2025-12",
      from: "2025-12-25",
      to: "2026-01-24",
    });
  });
});

describe("weekly and biweekly schedules", () => {
  it("starts on the configured weekday and advances by whole weeks", () => {
    expect(budgetSchedulePeriod(weekly, "2026-05-13")).toMatchObject({
      key: "W:2026-W19",
      from: "2026-05-10",
      to: "2026-05-16",
    });
    expect(budgetSchedulePeriod(weekly, "2026-05-13", 1).from).toBe("2026-05-17");
    expect(budgetSchedulePeriod({ ...weekly, weekStart: 1 }, "2026-05-13").from).toBe("2026-05-11");
  });

  it("advances a biweekly period by fourteen days and keeps keys unique", () => {
    const current = budgetSchedulePeriod(biweekly, "2026-05-13");
    const next = budgetSchedulePeriod(biweekly, "2026-05-13", 1);
    expect(next.from).toBe("2026-05-24");
    expect(next.to).toBe("2026-06-06");
    expect(next.key).not.toBe(current.key);
    expect(budgetSchedulePeriod(biweekly, next.from).key).toBe(next.key);
  });
});

describe("semi-monthly schedule", () => {
  it("splits at the 15th and wraps across a month", () => {
    expect(budgetSchedulePeriod(semimonthly, "2026-05-10")).toEqual({
      key: "S:2026-05-A",
      from: "2026-05-01",
      to: "2026-05-14",
    });
    expect(budgetSchedulePeriod(semimonthly, "2026-05-16")).toEqual({
      key: "S:2026-05-B",
      from: "2026-05-15",
      to: "2026-05-31",
    });
    expect(budgetSchedulePeriod(semimonthly, "2026-05-10", -1)).toEqual({
      key: "S:2026-04-B",
      from: "2026-04-15",
      to: "2026-04-30",
    });
    expect(budgetSchedulePeriod(semimonthly, "2026-01-02", -1)).toEqual({
      key: "S:2025-12-B",
      from: "2025-12-15",
      to: "2025-12-31",
    });
  });
});

describe("assigning ahead and Ready to Assign", () => {
  it("returns twelve distinct, contiguous periods", () => {
    const periods = budgetSchedulePeriods(weekly, "2026-05-13", 12);
    expect(new Set(periods.map((period) => period.key)).size).toBe(12);
    for (let i = 1; i < periods.length; i++) {
      expect(periods[i].from).toBe(
        new Date(Date.parse(`${periods[i - 1].to}T00:00:00Z`) + 86_400_000)
          .toISOString()
          .slice(0, 10),
      );
    }
  });

  it("does not count carry-in as new income", () => {
    expect(readyToAssign(1000, [{ base: 300 }, { base: 200, carryIn: 50 }])).toBe(500);
    expect(readyToAssign(100, [{ base: 300 }])).toBe(-200);
  });

  it("falls back to the old monthly boundary when a plan has no schedule", () => {
    expect(budgetScheduleOf({ monthStartDay: 10 })).toMatchObject({
      kind: "monthly",
      anchorDay: 10,
    });
    expect(normalizeBudgetSchedule({ kind: "every-three-months" }, 1)).toMatchObject({
      kind: "monthly",
      anchorDay: 1,
    });
  });
});
