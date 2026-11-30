import { describe, expect, it } from "vitest";
import { eventsInRange, type CalendarEvent } from "@/lib/calendar";

const event = (id: string, date: string, title = id): CalendarEvent => ({
  id,
  date,
  title,
  kind: "custom",
  source: "test",
  confidence: 1,
  asOf: "2026-11-30",
});

describe("eventsInRange", () => {
  it("keeps both ends and sorts by date then title", () => {
    const events = [event("c", "2026-12-02"), event("b", "2026-12-01"), event("a", "2026-11-30")];
    const out = eventsInRange(events, { from: "2026-11-30", to: "2026-12-02" });
    expect(out.map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("drops events outside the range", () => {
    expect(
      eventsInRange([event("old", "2026-11-29"), event("future", "2027-01-01")], {
        from: "2026-11-30",
        to: "2026-12-31",
      }),
    ).toEqual([]);
  });
});
