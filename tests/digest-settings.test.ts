import { describe, expect, it } from "vitest";
import { DEFAULT_DIGEST_SETTINGS, digestKindDue, parseDigestSettings } from "@/lib/digest-schedule";

const oneShot = (hour: number, minute = 0) => new Date(Date.UTC(2026, 10, 22, hour - 2, minute));

describe("digest settings", () => {
  it("defaults to a daily morning action and a weekly review", () => {
    expect(parseDigestSettings(null)).toEqual(DEFAULT_DIGEST_SETTINGS);
    expect(parseDigestSettings({ daily: { time: "7:00" } }).daily.time).toBe("09:00");
  });

  it("sends the daily digest once, after its time", () => {
    const settings = parseDigestSettings({
      daily: { enabled: true, time: "09:00" },
      weekly: { enabled: false },
    });
    expect(digestKindDue(oneShot(9), settings, { daily: null, weekly: "2026-11-16" })).toBe(
      "daily",
    );
    expect(digestKindDue(oneShot(5), settings, { daily: null, weekly: "2026-11-16" })).toBeNull();
    expect(
      digestKindDue(oneShot(10), settings, { daily: "2026-11-22", weekly: "2026-11-16" }),
    ).toBeNull();
  });

  it("respects quiet hours, including a window over midnight", () => {
    const settings = parseDigestSettings({
      daily: { enabled: true, time: "09:00" },
      weekly: { enabled: false },
    });
    expect(
      digestKindDue(
        oneShot(9),
        settings,
        { daily: null, weekly: null },
        {
          enabled: true,
          start: "08:00",
          end: "10:00",
        },
      ),
    ).toBeNull();
    expect(
      digestKindDue(
        oneShot(22),
        settings,
        { daily: null, weekly: null },
        {
          enabled: true,
          start: "22:00",
          end: "07:00",
        },
      ),
    ).toBeNull();
  });

  it("sends the weekly review once per week on its weekday", () => {
    const settings = parseDigestSettings({ weekly: { enabled: true, weekday: 0, time: "10:00" } });
    expect(digestKindDue(oneShot(10), settings, { daily: "2026-11-22", weekly: null })).toBe(
      "weekly",
    );
    expect(
      digestKindDue(oneShot(10), settings, { daily: "2026-11-22", weekly: "2026-11-22" }),
    ).toBeNull();
  });
});
