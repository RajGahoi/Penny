import { describe, expect, it } from "vitest";
import { classifyDocument } from "@/lib/document-kind";

describe("classifyDocument", () => {
  it("recognises statements and images", () => {
    expect(classifyDocument("account.csv", "text/csv")).toBe("statement");
    expect(classifyDocument("card.xlsx", "application/vnd.ms-excel")).toBe("statement");
    expect(classifyDocument("receipt.jpg", "image/jpeg")).toBe("receipt");
  });

  it("recognises pension, insurance and tax names", () => {
    expect(classifyDocument("דוח גמל 2026.csv", "text/csv")).toBe("pension_report");
    expect(classifyDocument("פוליסת ביטוח חיים.pdf", "application/pdf")).toBe("insurance_policy");
    expect(classifyDocument("טופס 106 2025.pdf", "application/pdf")).toBe("tax_form");
  });

  it("falls back to other", () => {
    expect(classifyDocument("notes.txt", "text/plain")).toBe("other");
  });
});
