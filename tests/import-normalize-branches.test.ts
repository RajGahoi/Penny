import { describe, expect, it } from "vitest";
import {
  normalizeImportRow,
  type NormalizeContext,
  type NormalizeExtras,
} from "@/lib/import/normalize";
import type { ImportDraftRow } from "@/lib/import/types";
import { chunkRows, isFatal, validateNormalizedRow } from "@/lib/import/validate";

// Mutation-focused coverage of normalizeImportRow. The first scoped Stryker run measured
// normalize.ts at 49.91%, the lowest file in the import set; these cases exercise the blank,
// debit/credit, FX, installment and sign-ambiguity branches one at a time.

const context = (overrides: Partial<NormalizeContext> = {}): NormalizeContext => ({
  dateOrder: "dmy",
  signConvention: "bankSigned",
  accountKind: "bank",
  accountId: 1,
  accountCurrency: "ILS",
  today: "2026-01-15",
  ...overrides,
});

const draft = (overrides: Partial<ImportDraftRow> = {}): ImportDraftRow => ({
  rowIndex: 0,
  include: true,
  date: "15/01/2026",
  processedDate: null,
  description: "Shop",
  amount: "-10",
  kind: "auto",
  accountId: null,
  accountRaw: "",
  categoryId: null,
  categoryName: null,
  categoryRaw: null,
  tags: [],
  owner: null,
  businessSharePct: 0,
  memo: null,
  originalAmount: null,
  originalCurrency: null,
  installmentNumber: null,
  installmentTotal: null,
  identifier: null,
  balance: null,
  sourceRef: "",
  ...overrides,
});

const normalize = (overrides: Partial<ImportDraftRow> = {}, extras: NormalizeExtras = {}) =>
  normalizeImportRow(draft(overrides), context(), extras);

describe("normalizeImportRow amount branches", () => {
  it("rejects a blank amount without debit/credit columns and an unparsable amount", () => {
    expect(normalize({ amount: "" }).row).toBeNull();
    expect(normalize({ amount: "" }).reasons.map((r) => r.code)).toContain("amountMissing");
    expect(normalize({ amount: "not money" }).row).toBeNull();
    expect(normalize({ amount: "not money" }).reasons.map((r) => r.code)).toContain(
      "amountInvalid",
    );
    expect(normalize({ amount: "0" }).row).toBeNull();
    expect(normalize({ amount: "0" }).reasons.map((r) => r.code)).toContain("amountZero");
  });

  it("enforces the 100,000,000 boundary and keeps the exact maximum", () => {
    expect(normalize({ amount: "100000000" }).reasons.map((r) => r.code)).not.toContain(
      "amountRange",
    );
    expect(normalize({ amount: "100000000.01" }).reasons.map((r) => r.code)).toContain(
      "amountRange",
    );
  });

  it("honours an explicit kind, including transfer, over the sign", () => {
    expect(normalize({ amount: "10", kind: "expense" }).row).toMatchObject({
      kind: "expense",
      signedAmount: -10,
      amount: 10,
    });
    expect(normalize({ amount: "10", kind: "income" }).row).toMatchObject({
      kind: "income",
      signedAmount: 10,
    });
    expect(normalize({ amount: "10", kind: "transfer" }).row).toMatchObject({
      kind: "transfer",
      signedAmount: 10,
    });
  });

  it("reads debit and credit columns and records both when they disagree", () => {
    const debit = normalizeImportRow(draft({ amount: "" }), context(), { debit: "50" });
    expect(debit.row).toMatchObject({ kind: "expense", amount: 50, signedAmount: -50 });

    const credit = normalizeImportRow(draft({ amount: "" }), context(), { credit: "70" });
    expect(credit.row).toMatchObject({ kind: "income", amount: 70, signedAmount: 70 });

    const debitWins = normalizeImportRow(draft({ amount: "" }), context(), {
      debit: "80",
      credit: "70",
    });
    expect(debitWins.reasons.map((r) => r.code)).toContain("debitCredit");
    // The stored amount is the net of the two columns, not the debit cell alone.
    expect(debitWins.row).toMatchObject({ kind: "expense", amount: 10, signedAmount: -10 });

    const creditWins = normalizeImportRow(draft({ amount: "" }), context(), {
      debit: "70",
      credit: "80",
    });
    expect(creditWins.row).toMatchObject({ kind: "income", amount: 10, signedAmount: 10 });
  });

  it("falls back to the edited amount when both debit and credit cells are blank", () => {
    const result = normalize({ amount: "12", debit: "", credit: "" });
    expect(result.row).toMatchObject({ kind: "income", amount: 12 });
    expect(result.reasons.map((r) => r.code)).not.toContain("amountMissing");
  });

  it("uses a nonblank debit cell even when the amount cell is blank", () => {
    const result = normalize({ amount: "", debit: "25" });
    expect(result.row).toMatchObject({ kind: "expense", amount: 25 });
    expect(result.reasons.map((r) => r.code)).not.toContain("amountMissing");
  });
});

describe("normalizeImportRow date, description and FX branches", () => {
  it("falls back to the transaction date when processedDate is invalid", () => {
    expect(normalize({ processedDate: "not a date" }).row?.processedDate).toBe("2026-01-15");
    expect(normalize({ processedDate: "16/01/2026" }).row?.processedDate).toBe("2026-01-16");
    expect(normalize({ date: "", processedDate: "16/01/2026" }).row).toBeNull();
    expect(normalize({ date: "1800-01-01" }).reasons.map((r) => r.code)).toContain("dateInvalid");
  });

  it("uses the identifier for an empty description and a placeholder when both are empty", () => {
    const withIdentifier = normalize({ description: "", identifier: "ABCD" });
    expect(withIdentifier.row?.description).toBe("ABCD");
    expect(withIdentifier.reasons.map((r) => r.code)).toContain("descriptionMissing");

    const empty = normalize({ description: "", identifier: null });
    expect(empty.row?.description).toBe("ללא תיאור");
  });

  it("normalizes FX originals, the account currency and the missing-currency reason", () => {
    const fx = normalize({ originalAmount: "100", originalCurrency: " usd " });
    expect(fx.row).toMatchObject({ originalAmount: 100, originalCurrency: "USD" });
    expect(fx.reasons.map((r) => r.code)).not.toContain("currencyMissing");

    const missing = normalize({ originalAmount: "100", originalCurrency: "  " });
    expect(missing.row?.originalCurrency).toBe("ILS");
    expect(missing.reasons.map((r) => r.code)).toContain("currencyMissing");

    const none = normalize({ originalAmount: null });
    expect(none.row?.originalAmount).toBe(10);
    expect(none.row?.originalCurrency).toBe("ILS");
  });

  it("records installments and balance at their boundaries", () => {
    expect(normalize({ installmentTotal: 1 }).reasons.map((r) => r.code)).not.toContain(
      "installments",
    );
    const three = normalize({ installmentTotal: 3, balance: "1234.5" });
    expect(three.reasons.map((r) => r.code)).toContain("installments");
    expect(three.row).toMatchObject({ installmentTotal: 3, balance: 1234.5 });

    expect(normalize({ installmentTotal: 0 }).row?.installmentTotal).toBeNull();
    expect(normalize({ installmentTotal: 1000 }).row?.installmentTotal).toBeNull();
    expect(normalize({ balance: null }).row?.balance).toBeNull();
  });

  it("keeps account/category metadata and truncates memo and description", () => {
    const row = normalize({
      categoryId: 4,
      tags: ["a"],
      memo: "x".repeat(510),
      description: "d".repeat(250),
      identifier: "i".repeat(120),
    }).row;
    expect(row).toMatchObject({ accountId: 1, categorySource: "user", categoryId: 4 });
    expect(row?.memo).toHaveLength(500);
    expect(row?.description).toHaveLength(200);
    expect(row?.identifier).toHaveLength(100);

    expect(normalize({ categoryId: null }).row?.categorySource).toBe("none");
  });

  it("adds kindAmbiguous only when classification is ambiguous", () => {
    const ambiguous = normalizeImportRow(
      draft({ amount: "10", description: "something" }),
      context({ signConvention: "unknown", allPositive: true }),
    );
    expect(ambiguous.row?.kind).toBe("expense");
    expect(ambiguous.row?.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(["signAmbiguous", "kindAmbiguous"]),
    );

    expect(normalize().row?.reasons.map((r) => r.code)).not.toContain("kindAmbiguous");
  });
});

describe("validateNormalizedRow remaining boundaries", () => {
  const row = (overrides: Record<string, unknown> = {}) =>
    ({
      rowIndex: 0,
      date: "2026-01-15",
      processedDate: "2026-01-15",
      description: "Shop",
      amount: 10,
      kind: "expense",
      signedAmount: -10,
      refund: false,
      accountId: 1,
      categoryId: null,
      categorySource: "none",
      tags: [],
      owner: null,
      businessSharePct: 0,
      memo: null,
      originalAmount: null,
      originalCurrency: null,
      installmentNumber: null,
      installmentTotal: null,
      identifier: null,
      balance: null,
      kindSource: "sign",
      confidence: 0.9,
      reasons: [],
      ...overrides,
    }) as never;

  it("fatal-checks every listed reason and leaves advisory reasons nonfatal", () => {
    for (const code of [
      "dateMissing",
      "dateInvalid",
      "descriptionMissing",
      "descriptionTooLong",
      "amountMissing",
      "amountInvalid",
      "amountZero",
      "amountRange",
      "accountMissing",
      "categoryKindMismatch",
      "ownerInvalid",
      "businessRange",
      "memoTooLong",
      "tagsInvalid",
    ]) {
      expect(isFatal([{ code } as never]), code).toBe(true);
    }
    expect(isFatal([{ code: "installments" } as never])).toBe(false);
    expect(isFatal([{ code: "signAmbiguous" } as never])).toBe(false);
  });

  it("rejects a description over 200, an amount over the max and a tag at the boundary", () => {
    const reasons = (overrides: Record<string, unknown>) =>
      validateNormalizedRow(row(overrides)).map((r) => r.code);
    expect(reasons({ description: "d".repeat(201) })).toContain("descriptionTooLong");
    expect(reasons({ amount: 100_000_001 })).toContain("amountRange");
    expect(reasons({ amount: 100_000_000 })).not.toContain("amountRange");
    expect(reasons({ tags: ["x".repeat(30)] })).not.toContain("tagsInvalid");
    expect(reasons({ tags: ["x".repeat(31)] })).toContain("tagsInvalid");
    expect(reasons({ tags: ["   "] })).toContain("tagsInvalid");
    expect(reasons({ tags: Array.from({ length: 21 }, (_, i) => `t${i}`) })).toContain(
      "tagsInvalid",
    );
  });

  it("rejects a non-ISO date, a missing category kind and a wrong-kind category", () => {
    const reasons = (overrides: Record<string, unknown>, context?: never) =>
      validateNormalizedRow(row(overrides), context).map((r) => r.code);
    expect(reasons({ date: "2026-1-15" })).toContain("dateInvalid");
    expect(reasons({ date: "2026-01-15extra" })).toContain("dateInvalid");
    expect(reasons({ categoryId: 3 }, {} as never)).toContain("categoryUnknown");
    expect(
      reasons({ categoryId: 3, kind: "transfer" }, { categoryKind: () => "expense" } as never),
    ).toContain("categoryKindMismatch");
    expect(reasons({ categoryId: 3 }, { categoryKind: () => "income" } as never)).toContain(
      "categoryKindMismatch",
    );
    expect(
      reasons({ categoryId: 3, kind: "income" }, { categoryKind: () => "expense" } as never),
    ).toContain("categoryKindMismatch");
  });

  it("chunks only real rows and validates memo at the exact limit", () => {
    expect(chunkRows([1, 2, 3], 3)).toEqual([[1, 2, 3]]);
    expect(chunkRows([1, 2, 3], 5)).toEqual([[1, 2, 3]]);
    expect(validateNormalizedRow(row({ memo: "x".repeat(500) }))).toEqual([]);
    expect(validateNormalizedRow(row({ memo: "x".repeat(501) })).map((r) => r.code)).toContain(
      "memoTooLong",
    );
  });
});
