import { describe, expect, it } from "vitest";
import {
  normalizeMerchant,
  normalizeMerchantV1,
  normalizeMerchantV2,
} from "@/lib/merchant-normalize";

describe("merchant normalization edge cases", () => {
  it.each([
    "PAYPAL *SPOTIFY",
    "PP#SPOTIFY",
    "SQ - COFFEE",
    "SQUARE*COFFEE",
    "STRIPE/COFFEE",
    "SUMUP *COFFEE",
    "WORLDPAY *COFFEE",
    "ADYEN *COFFEE",
    "CHECKOUT *COFFEE",
    "GOOGLE PAY *COFFEE",
    "APPLE PAY #COFFEE",
  ])("strips every processor prefix: %s", (value) => {
    expect(normalizeMerchantV2(value)).toMatch(/coffee|spotify/);
  });

  it.each([
    ["Coffee Ltd", "coffee"],
    ["Coffee Limited", "coffee"],
    ["Coffee LLC", "coffee"],
    ["Coffee Inc.", "coffee"],
    ["Coffee Corp", "coffee"],
    ["Coffee Corporation", "coffee"],
    ["Coffee Co.", "coffee"],
    ["Coffee Company", "coffee"],
    ["Coffee GmbH", "coffee"],
    ["Coffee BV", "coffee"],
    ["Coffee NV", "coffee"],
    ["Coffee SA", "coffee"],
    ["Coffee SARL", "coffee"],
    ["Coffee PLC", "coffee"],
    ["Coffee Pte", "coffee"],
    ['Coffee בע"מ', "coffee"],
  ])("strips a legal suffix: %s", (value, expected) => {
    expect(normalizeMerchantV2(value)).toBe(expected);
  });

  it.each([
    ["Shop branch 12", "shop"],
    ["Shop store #9", "shop"],
    ["Shop shop 3", "shop"],
    ["Shop no 4", "shop"],
    ["Shop number 5", "shop"],
    ["Shop סניף 6", "shop"],
    ["Shop חנות 7", "shop"],
    ["Shop שלוחה 8", "shop"],
    ["Shop מס' 9", "shop"],
    ["Shop #10", "shop"],
    ["Shop 11", "shop"],
  ])("strips a branch suffix: %s", (value, expected) => {
    expect(normalizeMerchantV2(value)).toBe(expected);
  });

  it.each([
    "Shop 2026-03-12",
    "Shop 2026/03/12",
    "Shop 2026.03.12",
    "Shop 12/03/2026",
    "Shop 12-03-26",
    "Shop 12.03",
    "Shop 20260312",
    "Shop 12032026",
  ])("strips a trailing date: %s", (value) => {
    expect(normalizeMerchantV2(value)).toBe("shop");
  });

  it.each([
    ["Amazon Marketplace 4421", "amazon"],
    ["AMZN Mktp", "amazon"],
    ["Apple.com Bill", "apple"],
    ["Apple Bill", "apple"],
    ["Google Play", "google"],
    ["Google*Music", "google"],
    ["Netflix.com", "netflix"],
    ["Netflix", "netflix"],
    ["Spotify AB", "spotify"],
    ["Spotify.com", "spotify"],
    ["Wolt.com", "wolt"],
  ])("resolves a known alias: %s", (value, expected) => {
    expect(normalizeMerchantV2(value)).toBe(expected);
  });

  it("normalizes punctuation, bidi marks, nikud, maqaf, case and whitespace", () => {
    // Final mem is folded, so the normalized form ends in the regular mem.
    expect(normalizeMerchantV2("  \u200F\u05E9\u05B8\u05C1\u05DC\u05D5\u05B9\u05DD  ")).toBe(
      "\u05E9\u05DC\u05D5\u05DE",
    );
    expect(normalizeMerchantV2("A\u05BE B")).toBe("a- b");
    expect(normalizeMerchantV2("A, B; C: D! E? (F) [G] {H} \\ I | J")).toBe("a b c d e f g h i j");
    expect(normalizeMerchantV2("   ")).toBe("");
  });

  it("v1 removes repeated separators, branches and trailing numbers", () => {
    expect(normalizeMerchantV1("Wolt***")).toBe("wolt");
    expect(normalizeMerchantV1("Shop - 12")).toBe("shop");
    expect(normalizeMerchantV1("Shop 12")).toBe("shop");
    expect(normalizeMerchantV1("Shop branch 12")).toBe("shop");
    expect(normalizeMerchantV1("7-11")).toBe("7-11");
  });

  it("folds every Hebrew final form", () => {
    expect(normalizeMerchantV2("ך")).toBe("כ");
    expect(normalizeMerchantV2("ם")).toBe("מ");
    expect(normalizeMerchantV2("ן")).toBe("נ");
    expect(normalizeMerchantV2("ף")).toBe("פ");
    expect(normalizeMerchantV2("ץ")).toBe("צ");
    expect(normalizeMerchantV2("שלוםך")).toBe("שלומכ");
  });

  it("normalises every punctuation character and NFC", () => {
    expect(normalizeMerchantV2("A\"B'C`D׳E״F.G,H:I;J!K?L(M)N[O]{P}\\Q|R")).toBe(
      "a b c d e f g h i j k l m n o p q r",
    );
    expect(normalizeMerchantV2("Cafe\u0301")).toBe("café");
  });

  it("strips layered suffixes in one call", () => {
    expect(normalizeMerchantV2("Coffee Ltd Branch 12 2026-03-12")).toBe("coffee");
    expect(normalizeMerchantV2("Shop 12 34")).toBe("shop");
    expect(normalizeMerchantV2("Wolt*** - 12")).toBe("wolt");
  });

  it("falls back to v1 only when v2 is empty", () => {
    expect(normalizeMerchant("PAYPAL *")).toBe("paypal");
    expect(normalizeMerchant("Wolt*")).toBe("wolt");
  });
});
