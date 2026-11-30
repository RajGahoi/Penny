import { beforeAll, describe, expect, it, vi } from "vitest";

const ai = vi.hoisted(() => ({ completeAI: vi.fn() }));
vi.mock("@/server/ai/ask", () => ({
  completeAI: ai.completeAI,
  aiSupportsImages: () => true,
}));
vi.mock("@/server/db/queries/settings", () => ({ getGlobalSetting: () => "openai" }));
vi.mock("unpdf", () => ({
  getDocumentProxy: vi.fn(async () => ({})),
  extractText: vi.fn(async () => ({ text: "statement without parseable rows" })),
}));

let extractDocument: typeof import("@/server/documents/extract").extractDocument;

beforeAll(async () => {
  delete process.env.PENNY_PIP_KILL;
  extractDocument = (await import("@/server/documents/extract")).extractDocument;
});

describe("PDF statement extraction", () => {
  it("reads the text layer and asks the model for rows", async () => {
    ai.completeAI.mockResolvedValueOnce(
      JSON.stringify({
        confidence: 0.7,
        transactions: [
          { date: "2026-11-01", description: "Shop", amount: 12, kind: "expense" },
          { date: "2026-11-02", description: "Bad", amount: 0, kind: "expense" },
        ],
      }),
    );
    const result = await extractDocument({
      kind: "statement",
      name: "statement.pdf",
      mime: "application/pdf",
      bytes: new TextEncoder().encode("%PDF-1.4"),
      consent: true,
    });
    expect(result.usedAI).toBe(true);
    expect(result.transactions).toHaveLength(1);
    expect(result.fields.rows).toBe(1);
  });
});
