import { describe, expect, it } from "vitest";
import { selectInsights, suggestionToInsight, type InsightDraft } from "@/lib/insight-evidence";
import type { Suggestion } from "@/lib/suggestions";

const today = "2026-11-29";

describe("suggestionToInsight", () => {
  it("maps a duplicate charge to evidence and an avoidable cost", () => {
    const suggestion = {
      key: "duplicate:2026-11-20:סופר:120",
      type: "duplicate",
      name: "סופר",
      amount: 120,
      date: "2026-11-20",
    } satisfies Suggestion;

    const insight = suggestionToInsight(suggestion, today);

    expect(insight.domain).toBe("cashflow");
    expect(insight.impactIls).toBe(120);
    expect(insight.impactKind).toBe("avoid_cost");
    expect(insight.evidence).toHaveLength(1);
    expect(insight.evidence[0]).toMatchObject({
      kind: "transaction",
      asOf: "2026-11-20",
      confidence: 0.7,
    });
    expect(insight.qualityScore).toBeGreaterThanOrEqual(3);
    expect(insight.whatWouldChange).toContain("לא רלוונטי");
  });

  it("maps bank fees to a yearly amount with a formula", () => {
    const suggestion = {
      key: "fees:2026",
      type: "fees",
      yearly: 240,
      count: 4,
    } satisfies Suggestion;

    const insight = suggestionToInsight(suggestion, today);

    expect(insight.domain).toBe("fees");
    expect(insight.impactIls).toBe(240);
    expect(insight.impactKind).toBe("save");
    expect(insight.evidence[0].formula).toContain("240");
    expect(insight.action.href).toBe("/calculators/bank-fees");
  });

  it("marks a thin emergency fund as a high-urgency risk", () => {
    const suggestion = {
      key: "emergency:2026-11",
      type: "emergency",
      months: 1.5,
      target: 30_000,
    } satisfies Suggestion;

    const insight = suggestionToInsight(suggestion, today);

    expect(insight.domain).toBe("savings");
    expect(insight.impactKind).toBe("risk");
    expect(insight.urgency).toBe(5);
    expect(insight.evidence[0].kind).toBe("account");
  });

  it("carries the tax-refund caveat into the evidence", () => {
    const suggestion = {
      key: "taxRefund:2024",
      type: "taxRefund",
      year: 2024,
      reason: "twoEmployers",
      payers: 2,
      months: 12,
    } satisfies Suggestion;

    const insight = suggestionToInsight(suggestion, today);

    expect(insight.domain).toBe("tax");
    expect(insight.evidence[0].formula).toContain("2");
    expect(insight.tradeoffs.join(" ")).toContain("אינו קביעה");
  });
});

describe("selectInsights", () => {
  const duplicate = (name: string, amount: number): InsightDraft =>
    suggestionToInsight(
      {
        key: `duplicate:2026-11-20:${name}:${amount}`,
        type: "duplicate",
        name,
        amount,
        date: "2026-11-20",
      } satisfies Suggestion,
      today,
    );

  it("caps the feed and keeps one row per dedupe key", () => {
    const row = duplicate("סופר", 120);
    const selected = selectInsights([row, row, duplicate("דלק", 200), duplicate("קפה", 30)], {
      perDomain: 3,
    });

    expect(selected).toHaveLength(3);
    expect(new Set(selected.map((insight) => insight.dedupeKey)).size).toBe(3);
  });

  it("limits how many insights one domain can occupy", () => {
    const selected = selectInsights(
      [duplicate("א", 100), duplicate("ב", 200), duplicate("ג", 300), duplicate("ד", 400)],
      { limit: 5, perDomain: 2 },
    );

    expect(selected).toHaveLength(2);
    expect(selected.every((insight) => insight.domain === "cashflow")).toBe(true);
  });

  it("drops an insight without evidence", () => {
    const empty: InsightDraft = { ...duplicate("סופר", 120), evidence: [] };

    expect(selectInsights([empty])).toEqual([]);
  });

  it("puts a larger avoidable cost ahead of a smaller one", () => {
    const selected = selectInsights([duplicate("קטן", 50), duplicate("גדול", 900)], {
      limit: 1,
    });

    expect(selected[0].impactIls).toBe(900);
  });
});
