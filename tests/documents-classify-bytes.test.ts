import { describe, expect, it } from "vitest";
import { classifyBytes } from "@/server/documents/classify";

const pdf = new TextEncoder().encode("%PDF-1.7");
const text = new TextEncoder().encode("date,amount\n2026-12-01,-10");

describe("classifyBytes Hebrew names", () => {
  it("recognises Hebrew pension, insurance, tax and receipt file names", () => {
    expect(classifyBytes("דוח גמל 2026.pdf", "application/pdf", pdf)).toBe("pension_report");
    expect(classifyBytes("קרן השתלמות.pdf", "application/pdf", pdf)).toBe("pension_report");
    expect(classifyBytes("פוליסת ביטוח חיים.pdf", "application/pdf", pdf)).toBe("insurance_policy");
    expect(classifyBytes("טופס 106 2025.pdf", "application/pdf", pdf)).toBe("tax_form");
    expect(classifyBytes("קבלה סופר.pdf", "application/pdf", pdf)).toBe("receipt");
    expect(classifyBytes("חשבונית חשמל.pdf", "application/pdf", pdf)).toBe("receipt");
  });

  it("still prefers bytes and returns the name fallback", () => {
    expect(classifyBytes("receipt.jpg", "image/jpeg", new Uint8Array([0xff, 0xd8]))).toBe(
      "receipt",
    );
    expect(classifyBytes("account.csv", "text/csv", text)).toBe("statement");
    expect(classifyBytes("notes.pdf", "application/pdf", pdf)).toBe("statement");
  });
});
