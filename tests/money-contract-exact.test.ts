import { describe, expect, it } from "vitest";
import {
  MAX_ABS_MINOR,
  MoneyContractError,
  assertCanonicalAmount,
  minorToAmount,
  parseMoneyToMinor,
} from "@/lib/money-contract";

const error = (value: unknown) => {
  try {
    parseMoneyToMinor(value);
  } catch (e) {
    return e as MoneyContractError;
  }
  return null;
};

describe("parseMoneyToMinor exact contract", () => {
  it.each([
    ["12", 1200],
    ["+12", 1200],
    ["-12", -1200],
    [".5", 50],
    ["12.", 1200],
    ["12.3", 1230],
    ["12.34", 1234],
    [" 12.34 ", 1234],
    ["0", 0],
    ["-0", 0],
    ["00.00", 0],
    ["+0.00", 0],
    ["100000000.00", MAX_ABS_MINOR],
  ])("string %s", (value, minor) => {
    expect(parseMoneyToMinor(value)).toBe(minor);
  });

  it.each([12, 12.3, 12.34, -12.34, 0, 0.1 + 0.2])("number %s", (value) => {
    expect(parseMoneyToMinor(value)).toBe(Math.round(value * 100));
  });

  it("normalises negative zero", () => {
    expect(Object.is(parseMoneyToMinor(-0), 0)).toBe(true);
  });

  it.each(["", " ", "1,000", "1e3", "NaN", "--1", "+-1", "1.2.3", ".", "+", "-"])(
    "rejects bad string %s",
    (value) => {
      expect(error(value)).toMatchObject({ code: "bad_money", name: "MoneyContractError" });
      expect(error(value)?.message).toBe("Invalid amount");
    },
  );

  it.each(["1.005", "0.001", "-1.001"])("rejects a third decimal in %s", (value) => {
    expect(error(value)).toMatchObject({ code: "money_precision" });
    expect(error(value)?.message).toBe("Amount has more than two decimals");
  });

  it("rejects unsafe numbers, non-finite values and non-numbers", () => {
    for (const value of [Number.NaN, Infinity, -Infinity, null, undefined, {}, [], true]) {
      expect(error(value)).toMatchObject({ code: "bad_money" });
    }
    expect(error(1.005)).toMatchObject({ code: "money_precision" });
    expect(error(100_000_000.01)).toMatchObject({ code: "money_magnitude" });
    expect(parseMoneyToMinor(100_000_000)).toBe(MAX_ABS_MINOR);
  });

  it("rejects string magnitudes beyond 12 digits or the minor cap", () => {
    expect(error("100000000.01")).toMatchObject({ code: "money_magnitude" });
    expect(error("1000000000.00")).toMatchObject({ code: "money_magnitude" });
    expect(error("000000000000.01")).toMatchObject({ code: "money_magnitude" });
    expect(error("999999999999999999999")).toMatchObject({ code: "money_magnitude" });
  });
});

describe("minorToAmount", () => {
  it("converts valid integers exactly", () => {
    expect(minorToAmount(0)).toBe(0);
    expect(minorToAmount(1234)).toBe(12.34);
    expect(minorToAmount(-1234)).toBe(-12.34);
    expect(minorToAmount(MAX_ABS_MINOR)).toBe(100_000_000);
  });

  it("rejects fractions, non-finite and too-large values", () => {
    for (const value of [1.5, Number.NaN, Infinity, -Infinity]) {
      expect(() => minorToAmount(value)).toThrow(MoneyContractError);
      expect(() => minorToAmount(value)).toThrow("Minor units must be an integer");
    }
    expect(() => minorToAmount(MAX_ABS_MINOR + 1)).toThrow("Amount is too large");
  });

  it("assertCanonicalAmount round-trips and rejects a third decimal", () => {
    expect(assertCanonicalAmount("12.34")).toBe(12.34);
    expect(assertCanonicalAmount(-1234)).toBe(-1234);
    expect(() => assertCanonicalAmount("1.005")).toThrow(MoneyContractError);
  });
});
