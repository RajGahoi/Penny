import { describe, expect, it } from "vitest";
import { coverageScore } from "@/lib/coverage";

const empty = {
  transactions: 0,
  accounts: 0,
  pension: 0,
  investments: 0,
  insurance: 0,
  goals: 0,
};

describe("coverageScore", () => {
  it("reports an empty workspace with all domains missing", () => {
    const score = coverageScore(empty);

    expect(score.score).toBe(0);
    expect(score.complete).toBe(false);
    expect(score.missing).toEqual([
      "תנועות",
      "חשבונות ונזילות",
      "פנסיה וחיסכון",
      "השקעות",
      "ביטוח",
      "יעדים",
    ]);
  });

  it("adds the domain weight once the domain has data", () => {
    const score = coverageScore({
      ...empty,
      transactions: 12,
      accounts: 2,
      goals: 1,
    });

    expect(score.score).toBe(55);
    expect(score.missing).toEqual(["פנסיה וחיסכון", "השקעות", "ביטוח"]);
    expect(score.domains.find((domain) => domain.key === "transactions")).toMatchObject({
      count: 12,
      status: "complete",
    });
  });

  it("is complete only when every domain has data", () => {
    const score = coverageScore({
      transactions: 1,
      accounts: 1,
      pension: 1,
      investments: 1,
      insurance: 1,
      goals: 1,
    });

    expect(score.score).toBe(100);
    expect(score.complete).toBe(true);
    expect(score.missing).toEqual([]);
  });

  it("does not let negative counts remove weight", () => {
    const score = coverageScore({ ...empty, transactions: -5 });

    expect(score.score).toBe(0);
    expect(score.domains.every((domain) => domain.count >= 0)).toBe(true);
  });
});
