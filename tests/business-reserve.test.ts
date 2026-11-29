import { describe, expect, it } from "vitest";
import { taxReserve } from "@/lib/business";

describe("taxReserve", () => {
  it("reserves a share of positive net income", () => {
    expect(taxReserve(10_000, 30)).toEqual({ pct: 30, reserve: 3_000, free: 7_000 });
  });

  it("never reserves against a loss", () => {
    expect(taxReserve(-2_000, 30)).toEqual({ pct: 30, reserve: 0, free: -2_000 });
  });

  it("clamps the percentage to 0-100", () => {
    expect(taxReserve(1_000, -5).reserve).toBe(0);
    expect(taxReserve(1_000, 150).reserve).toBe(1_000);
    expect(taxReserve(1_000, Number.NaN).reserve).toBe(0);
  });
});
