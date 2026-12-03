import { describe, expect, it } from "vitest";
import {
  bodyTooLarge,
  chunkRows,
  isFatal,
  rowsTooMany,
  validateNormalizedRow,
} from "@/lib/import/validate";
import { IMPORT_LIMITS, type NormalizedRow } from "@/lib/import/types";

const row = (overrides: Partial<NormalizedRow> = {}): NormalizedRow => ({
  rowIndex: 1,
  date: "2024-03-05",
  processedDate: "2024-03-05",
  description: "Shop",
  amount: 50,
  kind: "expense",
  signedAmount: -50,
  refund: false,
  accountId: 1,
  categoryId: null,
  categorySource: "none",
  tags: [],
  owner: null,
  businessSharePct: 0,
  memo: null,
  originalAmount: 50,
  originalCurrency: "ILS",
  installmentNumber: null,
  installmentTotal: null,
  identifier: null,
  balance: null,
  kindSource: "sign",
  confidence: 0.9,
  reasons: [],
  ...overrides,
});

const reasons = (r: NormalizedRow, ctx = {}) =>
  validateNormalizedRow(r, ctx).map(({ code, field }) => ({ code, field }));

describe("validateNormalizedRow exact reasons", () => {
  it("accepts a clean row", () => {
    expect(validateNormalizedRow(row())).toEqual([]);
  });

  it.each([
    ["not ISO", row({ date: "bad" }), "date", "dateInvalid"],
    ["impossible day", row({ date: "2024-02-31" }), "date", "dateInvalid"],
    ["too old", row({ date: "1989-12-31" }), "date", "dateInvalid"],
    ["too new", row({ date: "2101-01-01" }), "date", "dateInvalid"],
    ["empty text", row({ description: " " }), "description", "descriptionMissing"],
    [
      "long text",
      row({ description: "x".repeat(IMPORT_LIMITS.maxDescription + 1) }),
      "description",
      "descriptionTooLong",
    ],
    ["zero", row({ amount: 0 }), "amount", "amountZero"],
    ["negative", row({ amount: -1 }), "amount", "amountZero"],
    ["NaN", row({ amount: Number.NaN }), "amount", "amountZero"],
    ["amount over max", row({ amount: IMPORT_LIMITS.maxAmount + 1 }), "amount", "amountRange"],
    [
      "signed over max",
      row({ signedAmount: -(IMPORT_LIMITS.maxAmount + 1) }),
      "amount",
      "amountRange",
    ],
    ["non-finite signed", row({ signedAmount: Number.POSITIVE_INFINITY }), "amount", "amountRange"],
    ["expense positive", row({ signedAmount: 1 }), "amount", "amountInvalid"],
    ["income negative", row({ kind: "income", signedAmount: -1 }), "amount", "amountInvalid"],
    [
      "refund still positive",
      row({ kind: "expense", refund: true, signedAmount: -1 }),
      "amount",
      "amountInvalid",
    ],
    ["unknown kind", row({ kind: "weird" as NormalizedRow["kind"] }), "kind", "kindAmbiguous"],
    ["account zero", row({ accountId: 0 }), "account", "accountMissing"],
    ["account fraction", row({ accountId: 1.5 }), "account", "accountMissing"],
    [
      "account missing",
      row({ accountId: 9 }),
      "account",
      "accountMissing",
      { accountExists: () => false },
    ],
    [
      "category unknown",
      row({ categoryId: 1 }),
      "category",
      "categoryUnknown",
      { categoryKind: () => null },
    ],
    [
      "category non-expense",
      row({ categoryId: 1, kind: "transfer" }),
      "category",
      "categoryKindMismatch",
      { categoryKind: () => "expense" },
    ],
    [
      "category mismatch",
      row({ categoryId: 1, kind: "income" }),
      "category",
      "categoryKindMismatch",
      { categoryKind: () => "expense" },
    ],
    ["owner invalid", row({ owner: "ghost" }), "owner", "ownerInvalid", { memberIds: ["a"] }],
    ["business negative", row({ businessSharePct: -1 }), "business", "businessRange"],
    ["business over", row({ businessSharePct: 101 }), "business", "businessRange"],
    ["business fraction", row({ businessSharePct: 1.5 }), "business", "businessRange"],
    ["memo long", row({ memo: "x".repeat(IMPORT_LIMITS.maxMemo + 1) }), "memo", "memoTooLong"],
    [
      "too many tags",
      row({ tags: Array.from({ length: IMPORT_LIMITS.maxTags + 1 }, (_, i) => `t${i}`) }),
      "tags",
      "tagsInvalid",
    ],
    ["empty tag", row({ tags: ["ok", " "] }), "tags", "tagsInvalid"],
    [
      "long tag",
      row({ tags: ["ok", "x".repeat(IMPORT_LIMITS.maxTag + 1)] }),
      "tags",
      "tagsInvalid",
    ],
  ])("%s", (_name, input, field, code, ctx: Record<string, unknown> = {}) => {
    expect(reasons(input, ctx as Parameters<typeof validateNormalizedRow>[1])).toContainEqual({
      code,
      field,
    });
  });

  it("does not complain about a transfer sign, a null memo, a null category or a valid owner", () => {
    expect(validateNormalizedRow(row({ kind: "transfer", signedAmount: 5 }))).toEqual([]);
    expect(validateNormalizedRow(row({ memo: null, categoryId: null }))).toEqual([]);
    expect(validateNormalizedRow(row({ owner: "a" }), { memberIds: ["a"] })).toEqual([]);
  });

  it("classifies fatal reasons, size guards and chunks", () => {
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
    ])
      expect(isFatal([{ code } as never]), code).toBe(true);
    expect(isFatal([{ code: "duplicate" }, { code: "installments" }])).toBe(false);
    expect(bodyTooLarge(IMPORT_LIMITS.maxFileBytes + 1)).toBe(true);
    expect(bodyTooLarge(IMPORT_LIMITS.maxFileBytes)).toBe(false);
    expect(rowsTooMany(IMPORT_LIMITS.maxRows + 1)).toBe(true);
    expect(rowsTooMany(IMPORT_LIMITS.maxRows)).toBe(false);
    expect(chunkRows([], 2)).toEqual([]);
    expect(chunkRows([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });
});
