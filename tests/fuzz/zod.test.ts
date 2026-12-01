import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moneySchema } from "@/server/lib/http/schemas";
import { calculatorInputSchema } from "@/server/pip/calculators";
import { fuzzOptions } from "./support";

// L6 fuzz: a schema is the only thing between untrusted JSON and a calculation. safeParse may
// reject anything, but it may never throw or accept a non-finite amount.

const payload = fc.json({ maxDepth: 5 });
const jsonValue = fc.anything({ maxDepth: 4 });

describe("moneySchema", () => {
  it("never throws and never accepts a non-finite amount", () => {
    fc.assert(
      fc.property(jsonValue, (value) => {
        const parsed = moneySchema.safeParse(value);
        if (parsed.success) {
          expect(Number.isFinite(parsed.data)).toBe(true);
        }
      }),
      fuzzOptions,
    );
  });

  it("rejects NaN and Infinity strings", () => {
    for (const value of ["NaN", "Infinity", "-Infinity", "1e999", "", null, {}, []]) {
      expect(moneySchema.safeParse(value).success, JSON.stringify(value)).toBe(false);
    }
  });
});

describe("calculatorInputSchema", () => {
  it("never throws on arbitrary JSON", () => {
    fc.assert(
      fc.property(payload, (value) => {
        expect(() => calculatorInputSchema.safeParse(value)).not.toThrow();
      }),
      fuzzOptions,
    );
  });

  it("rejects an unknown calculator name instead of defaulting", () => {
    expect(calculatorInputSchema.safeParse({ name: "not-a-calculator" }).success).toBe(false);
  });
});
