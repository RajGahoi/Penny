import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const ai = vi.hoisted(() => ({ completeAI: vi.fn(), canSee: true }));
vi.mock("@/server/ai/ask", () => ({
  completeAI: ai.completeAI,
  aiSupportsImages: () => ai.canSee,
}));
vi.mock("@/server/db/queries/settings", () => ({ getGlobalSetting: () => "openai" }));

let extractDocument: typeof import("@/server/documents/extract").extractDocument;

beforeAll(async () => {
  delete process.env.PENNY_PIP_KILL;
  extractDocument = (await import("@/server/documents/extract")).extractDocument;
});

const bytes = (text: string) => new TextEncoder().encode(text);

describe("document extraction branches", () => {
  it("reads a receipt from PDF-like text", async () => {
    const result = await extractDocument({
      kind: "receipt",
      name: "receipt.txt",
      mime: "text/plain",
      bytes: bytes("Cafe\n01/11/2026\nTotal 42.00"),
      consent: false,
    });
    expect(result.receipt).toMatchObject({ merchant: "Cafe", amount: 42 });
    expect(result.usedAI).toBe(false);
  });

  it("reads a dd/mm/yyyy statement line", async () => {
    const result = await extractDocument({
      kind: "statement",
      name: "statement.txt",
      mime: "text/plain",
      bytes: bytes("01/11/2026 Shop -42"),
      consent: false,
    });
    expect(result.transactions?.[0]).toMatchObject({ date: "2026-11-01", amount: 42 });
  });

  it("reads dated statement lines from text", async () => {
    const result = await extractDocument({
      kind: "statement",
      name: "statement.txt",
      mime: "text/plain",
      bytes: bytes("2026-11-01 Shop 100\n2026-11-02 Salary -500"),
      consent: false,
    });
    expect(result.transactions).toHaveLength(2);
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("asks for consent for a kind that needs AI, but not for other", async () => {
    const needs = await extractDocument({
      kind: "insurance_policy",
      name: "policy.txt",
      mime: "text/plain",
      bytes: bytes("Life policy"),
      consent: false,
    });
    expect(needs.needsConsent).toBe(true);
    const other = await extractDocument({
      kind: "other",
      name: "notes.txt",
      mime: "text/plain",
      bytes: bytes("notes"),
      consent: false,
    });
    expect(other.needsConsent).toBe(false);
    expect(other.manual).toBe(true);
    const unsupported = await extractDocument({
      kind: "other",
      name: "notes.txt",
      mime: "text/plain",
      bytes: bytes("notes"),
      consent: true,
    });
    expect(unsupported.warnings).toContain("unsupported_kind");
  });

  it("reads an image with the model after consent", async () => {
    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({
        confidence: 0.8,
        receipt: { merchant: "Shop", date: "2026-11-01", amount: 25 },
      }),
    );
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const result = await extractDocument({
      kind: "receipt",
      name: "receipt.png",
      mime: "image/png",
      bytes: png,
      consent: true,
    });
    expect(result.usedAI).toBe(true);
    expect(result.receipt?.amount).toBe(25);
  });

  it("does not send an image when vision is unavailable", async () => {
    ai.canSee = false;
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const result = await extractDocument({
      kind: "receipt",
      name: "receipt.png",
      mime: "image/png",
      bytes: png,
      consent: true,
    });
    expect(result.warnings).toContain("vision_unavailable");
    ai.canSee = true;
  });

  it("parses a receipt and an empty answer from the model", async () => {
    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({
        confidence: 0.8,
        receipt: { merchant: "Cafe", date: "2026-11-01", amount: 30 },
      }),
    );
    const receipt = await extractDocument({
      kind: "receipt",
      name: "receipt.txt",
      mime: "text/plain",
      bytes: bytes("not a receipt"),
      consent: true,
    });
    expect(receipt.receipt?.merchant).toBe("Cafe");

    ai.completeAI.mockResolvedValueOnce(JSON.stringify({ confidence: 0.2 }));
    const empty = await extractDocument({
      kind: "insurance_policy",
      name: "policy.txt",
      mime: "text/plain",
      bytes: bytes("policy"),
      consent: true,
    });
    expect(empty.warnings).toContain("could_not_extract");
  });

  it("parses a pension report and a tax form from the model", async () => {
    const example = JSON.parse(readFileSync("public/pension-report.example.json", "utf8"));
    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({ confidence: 0.9, report: example, evidence: [{ label: "file" }] }),
    );
    const pension = await extractDocument({
      kind: "pension_report",
      name: "pension.txt",
      mime: "text/plain",
      bytes: bytes("pension report"),
      consent: true,
    });
    expect(pension.pension?.products.length).toBeGreaterThan(0);

    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({
        confidence: 0.8,
        tax: { year: 2026, form: "106", grossIncome: 100000, taxWithheld: 10000 },
      }),
    );
    const tax = await extractDocument({
      kind: "tax_form",
      name: "106.txt",
      mime: "text/plain",
      bytes: bytes("form 106"),
      consent: true,
    });
    expect(tax.taxForm).toMatchObject({ year: 2026, form: "106" });
  });

  it("falls back when the kill switch is set", async () => {
    process.env.PENNY_PIP_KILL = "1";
    const result = await extractDocument({
      kind: "insurance_policy",
      name: "policy.txt",
      mime: "text/plain",
      bytes: bytes("Life policy"),
      consent: true,
    });
    expect(result.manual).toBe(true);
    expect(result.warnings).toContain("ai_off");
    delete process.env.PENNY_PIP_KILL;
  });
});
