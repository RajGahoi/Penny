import { describe, expect, it } from "vitest";
import { ruleKindSigned } from "@/lib/import/rule-kind";

describe("rule kind sign", () => {
  it("turns a refund into a positive expense and an income into a positive row", () => {
    expect(ruleKindSigned({ amount: 10, refund: false, signedAmount: -10 }, "expense")).toBe(-10);
    expect(ruleKindSigned({ amount: 10, refund: true, signedAmount: -10 }, "expense")).toBe(10);
    expect(ruleKindSigned({ amount: 10, refund: false, signedAmount: -10 }, "income")).toBe(10);
  });

  it("keeps the row's signed amount for a transfer or an unknown kind", () => {
    expect(ruleKindSigned({ amount: 10, refund: true, signedAmount: -10 }, "transfer")).toBe(-10);
  });
});
