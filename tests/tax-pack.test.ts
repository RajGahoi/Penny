import { describe, expect, it } from "vitest";
import { getTaxPack, vatDueDates } from "@/lib/tax-pack";

describe("tax pack", () => {
  it("exposes the dated VAT figures with sources", () => {
    const pack = getTaxPack(2026);
    expect(pack).toMatchObject({ year: 2026, vatRate: 0.18, vatDueDay: 15 });
    expect(pack?.sources.vat).toContain("gov.il");
  });

  it("returns null for a year without a reviewed pack", () => {
    expect(getTaxPack(2031)).toBeNull();
  });

  it("lists monthly VAT dates in the following month", () => {
    expect(vatDueDates(2026, "monthly").slice(0, 3)).toEqual([
      "2026-02-15",
      "2026-03-15",
      "2026-04-15",
    ]);
    expect(vatDueDates(2026, "monthly").at(-1)).toBe("2027-01-15");
  });

  it("lists bi-monthly VAT dates after each two-month period", () => {
    expect(vatDueDates(2026, "bi_monthly")).toEqual([
      "2026-03-15",
      "2026-05-15",
      "2026-07-15",
      "2026-09-15",
      "2026-11-15",
      "2027-01-15",
    ]);
  });
});
