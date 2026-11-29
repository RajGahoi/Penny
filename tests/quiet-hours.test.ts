import { describe, expect, it } from "vitest";
import { isWithinQuietHours, minutesOfDay } from "@/lib/quiet-hours";

const at = (hour: number, minute = 0) => new Date(2026, 10, 29, hour, minute);

describe("minutesOfDay", () => {
  it("parses valid times and rejects invalid ones", () => {
    expect(minutesOfDay("00:00")).toBe(0);
    expect(minutesOfDay("07:30")).toBe(450);
    expect(minutesOfDay("23:59")).toBe(1439);
    expect(minutesOfDay("24:00")).toBeNull();
    expect(minutesOfDay("7:30")).toBeNull();
    expect(minutesOfDay("noon")).toBeNull();
  });
});

describe("isWithinQuietHours", () => {
  it("handles a window that crosses midnight", () => {
    expect(isWithinQuietHours(at(23), "22:00", "07:00")).toBe(true);
    expect(isWithinQuietHours(at(2), "22:00", "07:00")).toBe(true);
    expect(isWithinQuietHours(at(7), "22:00", "07:00")).toBe(false);
    expect(isWithinQuietHours(at(12), "22:00", "07:00")).toBe(false);
  });

  it("handles a daytime window", () => {
    expect(isWithinQuietHours(at(13), "12:00", "14:00")).toBe(true);
    expect(isWithinQuietHours(at(14), "12:00", "14:00")).toBe(false);
  });

  it("treats equal ends as no quiet window", () => {
    expect(isWithinQuietHours(at(0), "00:00", "00:00")).toBe(false);
  });

  it("ignores invalid times", () => {
    expect(isWithinQuietHours(at(23), "22:00", "oops")).toBe(false);
  });
});
