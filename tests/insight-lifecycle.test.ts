import { describe, expect, it } from "vitest";
import { addDaysISO, isInsightSuppressed } from "@/lib/insight-lifecycle";

describe("isInsightSuppressed", () => {
  it("keeps new, seen and planned insights visible", () => {
    expect(isInsightSuppressed(undefined, "2026-11-29")).toBe(false);
    expect(isInsightSuppressed({ status: "seen", snoozedUntil: null }, "2026-11-29")).toBe(false);
    expect(isInsightSuppressed({ status: "planned", snoozedUntil: null }, "2026-11-29")).toBe(
      false,
    );
  });

  it("hides done and dismissed insights", () => {
    expect(isInsightSuppressed({ status: "done", snoozedUntil: null }, "2026-11-29")).toBe(true);
    expect(isInsightSuppressed({ status: "dismissed", snoozedUntil: null }, "2026-11-29")).toBe(
      true,
    );
  });

  it("hides a snoozed insight until its date", () => {
    expect(
      isInsightSuppressed({ status: "snoozed", snoozedUntil: "2026-12-06" }, "2026-11-29"),
    ).toBe(true);
    expect(
      isInsightSuppressed({ status: "snoozed", snoozedUntil: "2026-11-29" }, "2026-11-29"),
    ).toBe(false);
    expect(isInsightSuppressed({ status: "snoozed", snoozedUntil: null }, "2026-11-29")).toBe(
      false,
    );
  });
});

describe("addDaysISO", () => {
  it("adds days across a month boundary", () => {
    expect(addDaysISO("2026-11-29", 7)).toBe("2026-12-06");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });
});
