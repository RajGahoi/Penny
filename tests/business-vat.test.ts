import { describe, expect, it } from "vitest";
import { amountWithVat } from "@/server/business/vat";

describe("amountWithVat", () => {
  it("adds VAT to an exclusive amount", () => {
    expect(amountWithVat(1000, 0.18, false)).toEqual({ net: 1000, vat: 180, gross: 1180 });
  });

  it("extracts VAT from an inclusive amount", () => {
    const line = amountWithVat(1180, 0.18, true);
    expect(line.gross).toBe(1180);
    expect(line.vat).toBe(180);
    expect(Math.round(line.net)).toBe(1000);
  });

  it("keeps cents at the boundary", () => {
    expect(amountWithVat(1, 0.18, false)).toEqual({ net: 1, vat: 0.18, gross: 1.18 });
  });
});
