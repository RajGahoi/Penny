import { describe, expect, it } from "vitest";
import { classifyKind } from "@/lib/import/classify";
import { categorizeRow } from "@/lib/import/categorize";
import {
  findPossibleRepeats,
  findRepeated,
  matchStored,
  scoreMatch,
  type DedupeRow,
} from "@/lib/import/dedupe";
import { parseImportDateRobust } from "@/lib/import/normalize";
import {
  bodyTooLarge,
  chunkRows,
  isFatal,
  rowsTooMany,
  validateNormalizedRow,
} from "@/lib/import/validate";
import {
  normalizeMerchant,
  normalizeMerchantV1,
  normalizeMerchantV2,
} from "@/lib/merchant-normalize";
import type { NormalizedRow } from "@/lib/import/types";

// Mutation-focused boundaries for the importer. Each case is a different branch of a function the
// scheduled Stryker job mutates: a flipped comparison or a dropped delimiter must be noticed here.

describe("parseImportDateRobust", () => {
  it("reads ISO, a time suffix, named months and relative days", () => {
    expect(parseImportDateRobust("2024-03-12T14:35:00Z")).toBe("2024-03-12");
    expect(parseImportDateRobust("12/03/2024")).toBe("2024-03-12");
    expect(parseImportDateRobust("12/03/2024", { order: "mdy" })).toBe("2024-12-03");
    expect(parseImportDateRobust("12 מרץ 2024")).toBe("2024-03-12");
    expect(parseImportDateRobust("12 Mar 24")).toBe("2024-03-12");
    expect(parseImportDateRobust("today", { today: "2026-01-15" })).toBe("2026-01-15");
    expect(parseImportDateRobust("אתמול", { today: "2026-01-15" })).toBe("2026-01-14");
  });

  it("uses the 1904 serial system only when asked", () => {
    expect(parseImportDateRobust("1", { serial1904: true })).toBe("1904-01-02");
    expect(parseImportDateRobust("1")).toBeNull();
    expect(parseImportDateRobust("45000")).toBe("2023-03-15");
    expect(parseImportDateRobust("999999")).toBeNull();
  });

  it("rolls a future short date back to last year and rejects a bad calendar day", () => {
    expect(parseImportDateRobust("20/12", { today: "2026-01-15" })).toBe("2025-12-20");
    expect(parseImportDateRobust("20/01", { today: "2026-01-15" })).toBe("2026-01-20");
    expect(parseImportDateRobust("31/02/2024")).toBeNull();
    expect(parseImportDateRobust("")).toBeNull();
    expect(parseImportDateRobust(null)).toBeNull();
  });
});

describe("merchant normalization", () => {
  it("strips processor prefixes, legal suffixes, branches and trailing dates", () => {
    expect(normalizeMerchantV2("PAYPAL *SPOTIFY AB")).toBe("spotify");
    expect(normalizeMerchantV2("SQ *COFFEE SHOP #1234")).toBe("coffee");
    expect(normalizeMerchantV2("ACME LTD.")).toBe("acme");
    expect(normalizeMerchantV2("SHOP 2024-03-12")).toBe("shop");
    expect(normalizeMerchantV2("חנות סניף 123")).toBe("חנות");
  });

  it("maps aliases and folds Hebrew final forms", () => {
    expect(normalizeMerchantV2("AMZN Mktp US*4H7Y0")).toBe("amazon");
    expect(normalizeMerchantV2("Apple.com/Bill")).toBe("apple");
    expect(normalizeMerchantV2("NETFLIX.COM")).toBe("netflix");
    expect(normalizeMerchantV2("Google*Play")).toBe("google");
    expect(normalizeMerchantV2("חן")).toBe("חנ");
  });

  it("keeps v1's learned trailing-number rule and falls back when v2 is empty", () => {
    expect(normalizeMerchantV1(" שופרסל 123 ")).toBe("שופרסל");
    expect(normalizeMerchantV2("שופרסל 123")).toBe("שופרסל");
    expect(normalizeMerchant("")).toBe("");
  });
});

describe("classifyKind", () => {
  const base = {
    description: "Shop",
    rawSigned: -10,
    amount: 10,
    explicitKind: "auto" as const,
    accountKind: "bank" as const,
    signConvention: "bankSigned" as const,
    hasCardCoverage: false,
    hasTransferPair: false,
  };

  it("gives the user, then a rule, the highest priority", () => {
    expect(classifyKind({ ...base, explicitKind: "refund" })).toMatchObject({
      kind: "expense",
      refund: true,
      kindSource: "user",
      confidence: 1,
    });
    expect(classifyKind({ ...base, explicitKind: "income" }).kindSource).toBe("user");
    expect(classifyKind({ ...base, ruleKind: "transfer" }).kindSource).toBe("rule");
  });

  it("treats a card credit column as a refund, not income", () => {
    const result = classifyKind({
      ...base,
      accountKind: "card",
      debitCreditKind: "income",
    });
    expect(result).toMatchObject({
      kind: "expense",
      refund: true,
      kindSource: "column",
      confidence: 0.95,
    });
  });

  it("reads sign and account kind, including card refunds and ambiguous all-positive files", () => {
    expect(
      classifyKind({ ...base, accountKind: "card", signConvention: "cardPositive", rawSigned: -5 }),
    ).toMatchObject({ kind: "expense", refund: true, kindSource: "sign" });
    expect(classifyKind({ ...base, rawSigned: -5 })).toMatchObject({
      kind: "expense",
      kindSource: "sign",
    });
    expect(classifyKind({ ...base, rawSigned: 5, description: "משכורת" })).toMatchObject({
      kind: "income",
      kindSource: "pattern",
    });
    expect(
      classifyKind({
        ...base,
        rawSigned: 5,
        signConvention: "unknown",
        allPositive: true,
      }),
    ).toMatchObject({ kind: "expense", confidence: 0.35, needsReview: true });
  });

  it("marks a card bill as a transfer only when a card account explains it", () => {
    expect(
      classifyKind({
        ...base,
        rawSigned: 5,
        description: "תשלום כרטיס אשראי",
        hasCardCoverage: true,
      }),
    ).toMatchObject({ kind: "transfer", kindSource: "pattern" });
    expect(classifyKind({ ...base, rawSigned: 5, description: "תשלום כרטיס אשראי" })).toMatchObject(
      { kind: "expense", needsReview: true, transferSuggested: true },
    );
  });
});

describe("categorizeRow", () => {
  const categories = [
    { id: 1, name: "Groceries", kind: "expense" as const },
    { id: 2, name: "Salary", kind: "income" as const },
    { id: 3, name: "Dining", kind: "expense" as const },
  ];

  it("prefers the user's category and then a rule", () => {
    expect(
      categorizeRow(
        { description: "Shop", kind: "expense", refund: false, categoryId: 3 },
        { categories },
      ),
    ).toMatchObject({ categoryId: 3, source: "user", confidence: 1 });
    expect(
      categorizeRow(
        { description: "Shop", kind: "expense", refund: false, ruleCategoryId: 1 },
        { categories },
      ),
    ).toMatchObject({ categoryId: 1, source: "rule", confidence: 0.97 });
  });

  it("refuses a wrong-kind category, a transfer and an income category on a refund", () => {
    expect(
      categorizeRow(
        { description: "Shop", kind: "expense", refund: false, categoryId: 2 },
        { categories },
      ),
    ).toMatchObject({ categoryId: null, source: "none" });
    expect(
      categorizeRow(
        { description: "Move", kind: "transfer", refund: false, categoryId: 1 },
        { categories },
      ),
    ).toMatchObject({ categoryId: null, source: "none" });
    expect(
      categorizeRow(
        { description: "Refund", kind: "expense", refund: true, categoryId: 2 },
        { categories },
      ),
    ).toMatchObject({ categoryId: null, source: "none" });
  });
});

describe("duplicate matching", () => {
  const row = (overrides: Partial<DedupeRow> = {}): DedupeRow => ({
    accountId: 1,
    date: "2026-01-15",
    description: "Coffee Shop",
    signedAmount: -12.5,
    ...overrides,
  });

  it("scores identifier, description, distance and installments", () => {
    const perfect = scoreMatch(
      row({ identifier: "abc", installmentNumber: 2, installmentTotal: 6 }),
      row({ identifier: "abc", installmentNumber: 2, installmentTotal: 6 }),
    );
    expect(perfect).toBe(170);
    expect(scoreMatch(row(), row({ date: "2026-01-16" }))).toBe(50);
    expect(scoreMatch(row({ description: "Zebra" }), row())).toBe(-30);
  });

  it("matches one-to-one and never merges two real coffees", () => {
    const stored = [{ ...row(), id: 11 }];
    const results = matchStored([row(), row()], stored);
    expect(results[0]).toMatchObject({ status: "duplicate", matchedId: 11 });
    expect(results[1]).toMatchObject({ status: "new", matchedId: null });
  });

  it("keeps a different same-day charge as a possible match only", () => {
    const results = matchStored(
      [row({ description: "Coffee Shop TLV" })],
      [{ ...row({ description: "Coffee Shop TLV Branch" }), id: 5 }],
    );
    expect(results[0].status).toBe("possibleDuplicate");
  });

  it("finds repeats in one file but not across accounts", () => {
    expect(findRepeated([row(), row()])).toEqual([false, true]);
    expect(findRepeated([row(), row({ accountId: 2 })])).toEqual([false, false]);
    expect(
      findPossibleRepeats([
        row({ description: "Coffee Shop" }),
        row({ description: "Coffee Shop TLV" }),
      ]),
    ).toEqual([false, true]);
    expect(
      findPossibleRepeats([
        row({ description: "Coffee Shop" }),
        row({ description: "Coffee Shop TLV Branch", accountId: 2 }),
      ]),
    ).toEqual([false, false]);
  });
});

describe("row validation", () => {
  const valid = (overrides: Partial<NormalizedRow> = {}): NormalizedRow => ({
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
  });

  it("accepts a valid row and rejects an impossible date, zero, wrong direction and range", () => {
    expect(validateNormalizedRow(valid())).toEqual([]);
    expect(validateNormalizedRow(valid({ date: "2024-02-31" })).map((r) => r.code)).toContain(
      "dateInvalid",
    );
    expect(validateNormalizedRow(valid({ amount: 0 })).map((r) => r.code)).toContain("amountZero");
    expect(validateNormalizedRow(valid({ signedAmount: 10 })).map((r) => r.code)).toContain(
      "amountInvalid",
    );
    expect(validateNormalizedRow(valid({ amount: 100_000_001 })).map((r) => r.code)).toContain(
      "amountRange",
    );
  });

  it("aggregates account, category, owner, business, memo and tag errors", () => {
    const codes = validateNormalizedRow(
      valid({
        accountId: 7,
        categoryId: 3,
        kind: "transfer",
        owner: "ghost",
        businessSharePct: 150,
        memo: "x".repeat(501),
        tags: ["ok", "", "y".repeat(50), "a", "b", "c"],
      }),
      {
        accountExists: () => false,
        categoryKind: () => "expense",
        memberIds: ["owner"],
      },
    ).map((reason) => reason.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        "accountMissing",
        "categoryKindMismatch",
        "ownerInvalid",
        "businessRange",
        "memoTooLong",
        "tagsInvalid",
      ]),
    );
    expect(isFatal([{ code: "ownerInvalid" }])).toBe(true);
    expect(isFatal([{ code: "refundSuggested" }])).toBe(false);
  });

  it("guards body size, row count and chunks on exact boundaries", () => {
    expect(bodyTooLarge(100, 100)).toBe(false);
    expect(bodyTooLarge(101, 100)).toBe(true);
    expect(rowsTooMany(100, 100)).toBe(false);
    expect(rowsTooMany(101, 100)).toBe(true);
    expect(chunkRows([], 2)).toEqual([]);
    expect(chunkRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
