import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const ai = vi.hoisted(() => ({ completeAI: vi.fn() }));
vi.mock("@/server/ai/ask", () => ({
  completeAI: ai.completeAI,
  aiSupportsImages: () => true,
}));
vi.mock("@/server/db/queries/settings", () => ({ getGlobalSetting: () => "openai" }));

let extractDocument: typeof import("@/server/documents/extract").extractDocument;

beforeAll(async () => {
  delete process.env.PENNY_PIP_KILL;
  extractDocument = (await import("@/server/documents/extract")).extractDocument;
});

const bytes = (text: string) => new TextEncoder().encode(text);

describe("document extraction", () => {
  it("parses a CSV statement locally", async () => {
    const result = await extractDocument({
      kind: "statement",
      name: "statement.csv",
      mime: "text/csv",
      bytes: bytes("date,description,amount\n2026-11-01,Shop,-10\n2026-11-02,Salary,100\n"),
      consent: false,
    });
    expect(result.usedAI).toBe(false);
    expect(result.transactions).toHaveLength(2);
    expect(result.transactions?.[0]).toMatchObject({ description: "Shop", kind: "expense" });
  });

  it("parses the example pension report JSON locally", async () => {
    const raw = readFileSync("public/pension-report.example.json", "utf8");
    const result = await extractDocument({
      kind: "pension_report",
      name: "pension.json",
      mime: "application/json",
      bytes: bytes(raw),
      consent: false,
    });
    expect(result.usedAI).toBe(false);
    expect(result.pension?.products.length).toBeGreaterThan(0);
    expect(result.fields.totalSavings).toBe(412000);
  });

  it("asks for consent before reading an image", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const result = await extractDocument({
      kind: "receipt",
      name: "receipt.png",
      mime: "image/png",
      bytes: png,
      consent: false,
    });
    expect(result.kind).toBe("receipt");
    expect(result.needsConsent).toBe(true);
  });

  it("leaves a scanned PDF for a person", async () => {
    const result = await extractDocument({
      kind: "statement",
      name: "scan.pdf",
      mime: "application/pdf",
      bytes: bytes("%PDF-1.4\nnot really a pdf"),
      consent: true,
    });
    expect(result.manual).toBe(true);
    expect(result.warnings).toContain("scanned_pdf_no_text_layer");
  });

  it("uses the model only after consent and parses a policy", async () => {
    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({
        confidence: 0.83,
        policy: { name: "Life", kind: "life", monthlyPremium: 80 },
        evidence: [{ label: "premium", quote: "80" }],
      }),
    );
    const result = await extractDocument({
      kind: "insurance_policy",
      name: "policy.txt",
      mime: "text/plain",
      bytes: bytes("Life policy, monthly premium 80"),
      consent: true,
    });
    expect(result.usedAI).toBe(true);
    expect(result.insurancePolicy?.name).toBe("Life");
    expect(ai.completeAI).toHaveBeenCalledOnce();
  });

  it("reports a failed model answer without throwing", async () => {
    ai.completeAI.mockResolvedValueOnce("not json");
    const result = await extractDocument({
      kind: "tax_form",
      name: "106.txt",
      mime: "text/plain",
      bytes: bytes("Form 106"),
      consent: true,
    });
    expect(result.manual).toBe(true);
    expect(result.warnings).toContain("ai_failed");
  });
});
