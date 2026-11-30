import { describe, expect, it } from "vitest";
import { inboxCard, inboxListText, inboxMarkup } from "@/server/bot/inbox";
import { agendaCard, coverageCard, insightMarkup, moreCard, todayCard } from "@/server/bot/today";
import { deadlinesMessage, vatMessage } from "@/server/bot/business";
import type { InboxDetail, InboxDocument } from "@/lib/documents";
import type { CoachDigest } from "@/server/coach/digest";

const document = (overrides: Partial<InboxDetail> = {}): InboxDetail => ({
  id: 7,
  fileName: "a.csv",
  originalName: "statement.csv",
  mime: "text/csv",
  size: 42,
  kind: "statement",
  status: "needs_review",
  confidence: 0.92,
  error: null,
  createdAt: "2026-11-30T10:00:00",
  consent: false,
  usedAi: false,
  extraction: {
    kind: "statement",
    confidence: 0.92,
    evidence: [{ label: "file", quote: "statement.csv" }],
    fields: { rows: 2 },
    transactions: [
      { date: "2026-11-01", description: "Shop", amount: 100, kind: "expense", confidence: 0.9 },
      { date: "2026-11-02", description: "Salary", amount: 500, kind: "income", confidence: 0.9 },
    ],
    warnings: ["skipped_rows"],
    needsConsent: false,
    usedAI: false,
    manual: false,
  },
  result: null,
  ...overrides,
});

const digest = (overrides: Partial<CoachDigest> = {}): CoachDigest => ({
  today: "2026-11-30",
  nextAction: {
    key: "insight-1",
    title: "Move cash",
    why: "It sits idle",
    impactIls: 420,
    confidence: 0.8,
    evidence: [
      {
        kind: "transaction",
        id: "1",
        label: "Checking",
        asOf: "2026-11-30",
        href: "/transactions",
        formula: "balance - cushion",
        confidence: 0.8,
      },
    ],
    href: "/accounts",
  },
  overdue: [],
  agenda: [
    {
      id: "bill:1",
      date: "2026-12-02",
      title: "Card bill",
      kind: "bill",
      source: "card",
      amount: 250,
      confidence: 1,
      asOf: "2026-11-30",
    },
  ],
  inboxCount: 2,
  coverage: { score: 70, complete: false, domains: [], missing: ["pension"] },
  coverageGaps: ["pension"],
  businessTasks: [],
  ...overrides,
});

describe("Telegram autopilot cards", () => {
  it("renders a document with its rows, warnings and review buttons", () => {
    const card = document();
    const text = inboxCard(card, false);
    expect(text).toContain("statement.csv");
    expect(text).toContain("2");
    expect(text).toContain("skipped rows");
    const markup = inboxMarkup(card, "en");
    expect(markup.inline_keyboard.flat().map((b) => b.callback_data)).toContain("d1:a:7");
    expect(
      inboxMarkup(document({ status: "approved" }), "en")
        .inline_keyboard.flat()
        .map((b) => b.callback_data),
    ).not.toContain("d1:a:7");
    expect(
      inboxMarkup(document({ extraction: { ...document().extraction!, needsConsent: true } }), "en")
        .inline_keyboard.flat()
        .map((b) => b.callback_data),
    ).toContain("d1:x:7");
  });

  it("hides amounts and handles every extraction shape", () => {
    const hidden = inboxCard(document(), true);
    expect(hidden).toContain("•••");
    const receipt = document({
      kind: "receipt",
      extraction: {
        ...document().extraction!,
        kind: "receipt",
        transactions: undefined,
        receipt: { merchant: "Shop", date: "2026-11-01", amount: 25, transactionId: 4 },
      },
    });
    expect(inboxCard(receipt, false)).toContain("התאמה");
    const pension = document({
      kind: "pension_report",
      extraction: {
        ...document().extraction!,
        kind: "pension_report",
        transactions: undefined,
        pension: {
          asOf: "2026-06-30",
          member: "A",
          source: "x",
          file: null,
          issuedAt: null,
          agent: null,
          totalSavings: 1000,
          summary: {},
          products: [],
          insurance: [],
        },
      },
    });
    expect(inboxCard(pension, false)).toContain("1,000");
    const policy = document({
      kind: "insurance_policy",
      extraction: {
        ...document().extraction!,
        kind: "insurance_policy",
        transactions: undefined,
        insurancePolicy: { name: "Life", kind: "life", monthlyPremium: 80 },
      },
    });
    expect(inboxCard(policy, false)).toContain("Life");
    const tax = document({
      kind: "tax_form",
      extraction: {
        ...document().extraction!,
        kind: "tax_form",
        transactions: undefined,
        taxForm: { year: 2025, form: "106" },
      },
    });
    expect(inboxCard(tax, false)).toContain("106");
    expect(inboxCard(document({ extraction: null }), false)).toContain("אין חילוץ");
  });

  it("lists waiting documents", () => {
    const docs: InboxDocument[] = [
      {
        id: 1,
        fileName: "a",
        originalName: "a.csv",
        mime: "text/csv",
        size: 1,
        kind: "statement",
        status: "needs_review",
        confidence: 0.5,
        error: null,
        createdAt: "2026-11-30",
      },
    ];
    expect(inboxListText(1, docs)).toContain("a.csv");
    expect(inboxListText(1, [])).toContain("אין מסמכים");
  });

  it("renders Today, agenda, coverage and more", () => {
    expect(todayCard(digest(), false).text).toContain("Move cash");
    expect(todayCard(digest({ nextAction: null }), false).text).toContain("אין פעולה");
    expect(agendaCard(digest()).text).toContain("Card bill");
    expect(agendaCard(digest({ agenda: [] })).text).toContain("אין אירועים");
    expect(coverageCard(digest()).text).toContain("pension");
    expect(
      coverageCard(
        digest({
          coverage: { score: 100, complete: true, domains: [], missing: [] },
          coverageGaps: [],
        }),
      ).text,
    ).toContain("מכוסים");
    expect(moreCard().text).toContain("/ask");
    expect(insightMarkup("en").inline_keyboard.flat()[0].callback_data).toBe("i1:d:0");
  });

  it("formats VAT and deadlines without a database profile", () => {
    expect(vatMessage(1, true)).toContain("•••");
    expect(deadlinesMessage(1)).toContain("VAT report");
  });
});
