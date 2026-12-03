import { describe, expect, it } from "vitest";
import { classifyKind, type ClassifyInput, type ClassifyResult } from "@/lib/import/classify";

const input = (overrides: Partial<ClassifyInput> = {}): ClassifyInput => ({
  description: "שופרסל",
  rawSigned: -100,
  amount: 100,
  explicitKind: "auto",
  accountKind: "bank",
  signConvention: "bankSigned",
  hasCardCoverage: false,
  hasTransferPair: false,
  ...overrides,
});

const exact = (result: Partial<ClassifyResult> & Pick<ClassifyResult, "kind" | "kindSource">) =>
  ({
    refund: false,
    confidence: 0.9,
    needsReview: false,
    transferSuggested: false,
    reasons: [],
    ...result,
    kind: result.kind,
    kindSource: result.kindSource,
  }) as ClassifyResult;

describe("classifyKind exact result", () => {
  it.each<[string, ClassifyInput, ClassifyResult]>([
    [
      "user refund",
      input({ explicitKind: "refund" }),
      exact({
        kind: "expense",
        kindSource: "user",
        refund: true,
        confidence: 1,
        reasons: [{ code: "refundSuggested", detail: "user" }],
      }),
    ],
    [
      "user income",
      input({ explicitKind: "income" }),
      exact({ kind: "income", kindSource: "user", confidence: 1 }),
    ],
    [
      "rule transfer",
      input({ ruleKind: "transfer" }),
      exact({ kind: "transfer", kindSource: "rule", confidence: 0.97 }),
    ],
    [
      "bank debit column",
      input({ debitCreditKind: "expense", rawSigned: -50, amount: 50 }),
      exact({
        kind: "expense",
        kindSource: "column",
        confidence: 0.95,
        reasons: [{ code: "debitCredit" }],
      }),
    ],
    [
      "card credit column is a refund",
      input({ accountKind: "card", debitCreditKind: "income", rawSigned: 50, amount: 50 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "column",
        confidence: 0.95,
        reasons: [{ code: "debitCredit" }],
      }),
    ],
    [
      "cardPositive negative",
      input({ accountKind: "card", signConvention: "cardPositive", rawSigned: -12, amount: 12 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "sign",
        confidence: 0.9,
        reasons: [{ code: "refundSuggested" }],
      }),
    ],
    [
      "cardPositive charge",
      input({ accountKind: "card", signConvention: "cardPositive", rawSigned: 12, amount: 12 }),
      exact({ kind: "expense", kindSource: "sign", confidence: 0.97 }),
    ],
    [
      "cardNegative credit",
      input({ accountKind: "card", signConvention: "cardNegative", rawSigned: 12, amount: 12 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "sign",
        confidence: 0.9,
        reasons: [{ code: "refundSuggested" }],
      }),
    ],
    [
      "cardNegative refund word",
      input({
        accountKind: "card",
        signConvention: "cardNegative",
        rawSigned: -12,
        amount: 12,
        description: "store refund",
      }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "sign",
        confidence: 0.9,
        reasons: [{ code: "refundSuggested" }],
      }),
    ],
    [
      "cardNegative charge",
      input({ accountKind: "card", signConvention: "cardNegative", rawSigned: -12, amount: 12 }),
      exact({ kind: "expense", kindSource: "sign", confidence: 0.95 }),
    ],
    [
      "card unknown negative",
      input({ accountKind: "card", signConvention: "unknown", rawSigned: -12, amount: 12 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "pattern",
        confidence: 0.85,
        reasons: [{ code: "refundSuggested" }],
      }),
    ],
    [
      "card unknown positive charge",
      input({ accountKind: "card", signConvention: "unknown", rawSigned: 12, amount: 12 }),
      exact({ kind: "expense", kindSource: "sign", confidence: 0.9 }),
    ],
    [
      "card unknown zero",
      input({ accountKind: "card", signConvention: "unknown", rawSigned: 0, amount: 0 }),
      exact({ kind: "expense", kindSource: "sign", confidence: 0.8 }),
    ],
    [
      "tax refund",
      input({ description: "החזר מס", rawSigned: 300, amount: 300 }),
      exact({ kind: "income", kindSource: "pattern", confidence: 0.95 }),
    ],
    [
      "salary",
      input({ description: "משכורת ינואר", rawSigned: 9000, amount: 9000 }),
      exact({ kind: "income", kindSource: "pattern", confidence: 0.95 }),
    ],
    [
      "loan deposit",
      input({ description: "הלוואה מבנק", rawSigned: 5000, amount: 5000 }),
      exact({
        kind: "transfer",
        kindSource: "pattern",
        confidence: 0.9,
        reasons: [{ code: "loanTransfer" }],
      }),
    ],
    [
      "card bill with coverage",
      input({
        description: "חיוב כרטיס ויזה 1234",
        rawSigned: -4000,
        amount: 4000,
        hasCardCoverage: true,
      }),
      exact({
        kind: "transfer",
        kindSource: "pattern",
        confidence: 0.9,
        reasons: [{ code: "cardBillTransfer" }],
      }),
    ],
    [
      "card bill without coverage",
      input({ description: "חיוב כרטיס ויזה 1234", rawSigned: -4000, amount: 4000 }),
      exact({
        kind: "expense",
        kindSource: "pattern",
        confidence: 0.6,
        needsReview: true,
        transferSuggested: true,
        reasons: [{ code: "cardBillSuggested" }],
      }),
    ],
    [
      "positive refund word",
      input({ description: "זיכוי רכישה", rawSigned: 45, amount: 45 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "pattern",
        confidence: 0.85,
        reasons: [{ code: "refundSuggested" }],
      }),
    ],
    [
      "positive transfer with pair",
      input({ description: "העברה לחשבון", rawSigned: 80, amount: 80, hasTransferPair: true }),
      exact({
        kind: "transfer",
        kindSource: "pattern",
        confidence: 0.9,
        reasons: [{ code: "transferSuggested" }],
      }),
    ],
    [
      "positive transfer without pair",
      input({ description: "העברה לחשבון", rawSigned: 80, amount: 80 }),
      exact({
        kind: "expense",
        refund: true,
        kindSource: "pattern",
        confidence: 0.5,
        needsReview: true,
        transferSuggested: true,
        reasons: [{ code: "transferSuggested" }],
      }),
    ],
    [
      "all-positive unknown file",
      input({
        description: "unknown merchant",
        rawSigned: 100,
        amount: 100,
        signConvention: "unknown",
        allPositive: true,
      }),
      exact({
        kind: "expense",
        kindSource: "default",
        confidence: 0.35,
        needsReview: true,
        reasons: [{ code: "signAmbiguous" }],
      }),
    ],
    [
      "positive unknown with known sign",
      input({ description: "unknown merchant", rawSigned: 80, amount: 80 }),
      exact({ kind: "income", kindSource: "sign", confidence: 0.8 }),
    ],
    [
      "negative card bill with coverage",
      input({
        description: "חיוב כרטיס ויזה 1234",
        rawSigned: -400,
        amount: 400,
        hasCardCoverage: true,
      }),
      exact({
        kind: "transfer",
        kindSource: "pattern",
        confidence: 0.9,
        reasons: [{ code: "cardBillTransfer" }],
      }),
    ],
    [
      "negative card bill without coverage",
      input({ description: "חיוב כרטיס ויזה 1234", rawSigned: -400, amount: 400 }),
      exact({
        kind: "expense",
        kindSource: "pattern",
        confidence: 0.6,
        needsReview: true,
        transferSuggested: true,
        reasons: [{ code: "cardBillSuggested" }],
      }),
    ],
    [
      "negative transfer with pair",
      input({ description: "ביט לדני", rawSigned: -80, amount: 80, hasTransferPair: true }),
      exact({
        kind: "transfer",
        kindSource: "pattern",
        confidence: 0.9,
        reasons: [{ code: "transferSuggested" }],
      }),
    ],
    [
      "negative transfer without pair",
      input({ description: "ביט לדני", rawSigned: -80, amount: 80 }),
      exact({
        kind: "expense",
        kindSource: "pattern",
        confidence: 0.55,
        needsReview: true,
        transferSuggested: true,
        reasons: [{ code: "transferSuggested" }],
      }),
    ],
    [
      "negative ordinary",
      input({ rawSigned: -80, amount: 80 }),
      exact({ kind: "expense", kindSource: "sign", confidence: 0.95 }),
    ],
    [
      "zero ordinary",
      input({ rawSigned: 0, amount: 0 }),
      exact({
        kind: "expense",
        kindSource: "default",
        confidence: 0,
        needsReview: true,
        reasons: [{ code: "signAmbiguous" }],
      }),
    ],
  ])("%s", (_name, args, expected) => {
    expect(classifyKind(args)).toEqual(expected);
  });
});
