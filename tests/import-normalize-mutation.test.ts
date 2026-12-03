import { describe, expect, it } from "vitest";
import type { ImportDraftRow } from "@/lib/import/types";
import {
  normalizeImportRow,
  parseImportDateRobust,
  type NormalizeContext,
} from "@/lib/import/normalize";

const context: NormalizeContext = {
  dateOrder: "dmy",
  signConvention: "bankSigned",
  accountKind: "bank",
  accountId: 7,
  accountCurrency: "ILS",
  today: "2026-12-03",
};

function draft(overrides: Partial<ImportDraftRow> = {}): ImportDraftRow {
  return {
    rowIndex: 0,
    include: true,
    date: "2026-12-01",
    processedDate: null,
    description: "Coffee",
    amount: "-10.5",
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
  };
}

const run = (
  overrides: Partial<ImportDraftRow> = {},
  ctx: Partial<NormalizeContext> = {},
  extras = {},
) => normalizeImportRow(draft(overrides), { ...context, ...ctx }, extras);

describe("robust date parser edge cases", () => {
  it("parses every supported shape", () => {
    expect(parseImportDateRobust("2024-03-12")).toBe("2024-03-12");
    expect(parseImportDateRobust("2024.03.12 14:35:59.123Z")).toBe("2024-03-12");
    expect(parseImportDateRobust("12/03/2024 14:35 +02:00")).toBe("2024-03-12");
    expect(parseImportDateRobust("12 מרץ 2024")).toBe("2024-03-12");
    expect(parseImportDateRobust("12-Mar-24")).toBe("2024-03-12");
    expect(parseImportDateRobust("today", { today: "2026-12-03" })).toBe("2026-12-03");
    expect(parseImportDateRobust("אתמול", { today: "2026-12-03" })).toBe("2026-12-02");
    expect(parseImportDateRobust("מחר", { today: "2026-12-03" })).toBe("2026-12-04");
    expect(parseImportDateRobust("45292")).toBe("2024-01-01");
    expect(parseImportDateRobust("0", { serial1904: true })).toBe("1904-01-01");
    expect(parseImportDateRobust("45292.75", { serial1904: true })).toBe("2028-01-02");
  });

  it("honours mdy/ymd/dmy and rolls a future short date back a year", () => {
    expect(parseImportDateRobust("03/12/2024", { order: "mdy" })).toBe("2024-03-12");
    expect(parseImportDateRobust("03/12/2024", { order: "dmy" })).toBe("2024-12-03");
    expect(parseImportDateRobust("2024/12/03", { order: "ymd" })).toBe("2024-12-03");
    expect(parseImportDateRobust("03/12", { order: "mdy", today: "2026-12-03" })).toBe(
      "2026-03-12",
    );
    expect(parseImportDateRobust("25/12", { order: "dmy", today: "2026-12-03" })).toBe(
      "2025-12-25",
    );
  });

  it("rejects impossible, out-of-range and empty values", () => {
    expect(parseImportDateRobust("")).toBeNull();
    expect(parseImportDateRobust(null)).toBeNull();
    expect(parseImportDateRobust("2024-02-31")).toBeNull();
    expect(parseImportDateRobust("13/13/2024")).toBeNull();
    expect(parseImportDateRobust("99999")).toBeNull();
    expect(parseImportDateRobust("0", { serial1904: true, today: "1900-01-01" })).toBe(
      "1904-01-01",
    );
    expect(parseImportDateRobust("-1", { serial1904: true })).toBeNull();
    expect(parseImportDateRobust("12/03/24", { order: "ymd" })).toBe("2024-03-12");
  });
});

describe("normalizeImportRow edge cases", () => {
  it("blocks missing, invalid, out-of-range dates and missing amounts", () => {
    expect(run({ date: " " }).reasons).toContainEqual({ code: "dateMissing", field: "date" });
    expect(run({ date: "nope" }).reasons).toContainEqual({ code: "dateInvalid", field: "date" });
    expect(run({ date: "1989-12-31" }).reasons).toContainEqual({
      code: "dateInvalid",
      field: "date",
    });
    expect(run({ amount: " " }).reasons).toContainEqual({
      code: "amountMissing",
      field: "amount",
    });
    expect(run({ amount: "abc" }).reasons).toContainEqual({
      code: "amountInvalid",
      field: "amount",
    });
    expect(run({ amount: "0" }).reasons).toContainEqual({ code: "amountZero", field: "amount" });
    expect(run({ amount: "100000000.01" }).reasons).toContainEqual({
      code: "amountRange",
      field: "amount",
    });
  });

  it("falls back to identifier, then a placeholder, and cleans control/bidi text", () => {
    const identifier = run({ description: "\u0000\u200f", identifier: "Shop\u0007Name" });
    expect(identifier.row?.description).toBe("Shop Name");
    expect(identifier.reasons).toContainEqual({ code: "descriptionMissing", field: "description" });

    const placeholder = run({ description: "", identifier: null });
    expect(placeholder.row?.description).toBe("ללא תיאור");
  });

  it("derives direction from debit/credit, including both and blank cells", () => {
    expect(run({}, { dateOrder: "dmy" }, { debit: "10", credit: "" }).row).toMatchObject({
      kind: "expense",
      signedAmount: -10,
    });
    expect(run({}, { dateOrder: "dmy" }, { debit: "", credit: "15" }).row).toMatchObject({
      kind: "income",
      signedAmount: 15,
    });
    const both = run({}, { dateOrder: "dmy" }, { debit: "10", credit: "12" });
    expect(both.row?.kind).toBe("income");
    expect(both.reasons).toContainEqual({ code: "debitCredit", detail: "both" });
    const edited = run({ amount: "20", debit: "", credit: "" }, { dateOrder: "dmy" });
    expect(edited.row).toMatchObject({ amount: 20 });
  });

  it("applies explicit kinds and every sign convention", () => {
    expect(run({ amount: "10", kind: "expense" }).row).toMatchObject({
      kind: "expense",
      signedAmount: -10,
    });
    expect(run({ amount: "10", kind: "income" }).row).toMatchObject({
      kind: "income",
      signedAmount: 10,
    });
    expect(run({ amount: "-10", kind: "transfer" }).row).toMatchObject({
      kind: "transfer",
      signedAmount: -10,
    });
    for (const signConvention of ["cardPositive", "cardNegative", "explicit", "unknown"] as const) {
      expect(run({ amount: "-10" }, { signConvention }).row?.signedAmount).toBe(-10);
    }
  });

  it("keeps original currency, installments, balance, memo and user category", () => {
    const result = run({
      amount: "-10",
      originalAmount: "3.25",
      originalCurrency: " usd ",
      installmentNumber: 2.9,
      installmentTotal: 4,
      balance: "-100.555",
      memo: "note\u0000x",
      categoryId: 3,
      tags: ["a"],
      owner: "me",
      businessSharePct: 50,
      identifier: "id-1",
      processedDate: "2026-11-30",
    });
    expect(result.row).toMatchObject({
      originalAmount: 3.25,
      originalCurrency: "USD",
      installmentNumber: 2,
      installmentTotal: 4,
      balance: -100.56,
      memo: "note x",
      categoryId: 3,
      categorySource: "user",
      tags: ["a"],
      owner: "me",
      businessSharePct: 50,
      identifier: "id-1",
      processedDate: "2026-11-30",
    });
    expect(result.reasons).toContainEqual({ code: "installments", detail: "4" });
  });

  it("handles original amount without a currency and ignores invalid installment counts", () => {
    const missing = run({ originalAmount: "3", originalCurrency: "" });
    expect(missing.reasons).toContainEqual({ code: "currencyMissing" });
    expect(missing.row?.originalCurrency).toBe("ILS");

    const ignored = run({ installmentTotal: 1000, installmentNumber: 0 });
    expect(ignored.row?.installmentTotal).toBeNull();
    expect(ignored.row?.installmentNumber).toBeNull();
  });

  it("keeps an ambiguous sign and marks the kind ambiguous", () => {
    const result = run(
      { amount: "10" },
      { accountKind: "other", signConvention: "unknown", allPositive: true },
    );
    expect(result.reasons.some((r) => r.code === "signAmbiguous")).toBe(true);
    expect(result.reasons.some((r) => r.code === "kindAmbiguous")).toBe(true);
  });

  it("uses the processed date and falls back to the transaction date", () => {
    expect(run({ processedDate: "2026-11-30", date: "2026-12-01" }).row?.processedDate).toBe(
      "2026-11-30",
    );
    expect(run({ processedDate: null }).row?.processedDate).toBe("2026-12-01");
  });
});
