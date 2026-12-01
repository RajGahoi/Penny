import { describe, expect, it } from "vitest";
import { BANK_PROVIDERS } from "@/lib/types";
import {
  AGGREGATOR_REGISTRY,
  availableAggregators,
  partnershipAggregators,
} from "@/server/aggregators/registry";

const SCRAPERS = [
  "isracard",
  "cal",
  "max",
  "amex",
  "hapoalim",
  "leumi",
  "mizrahi",
  "discount",
  "mercantile",
  "beinleumi",
  "otsarHahayal",
  "pagi",
  "yahav",
  "massad",
  "union",
  "beyahadBishvilha",
  "behatsdaa",
  "oneZero",
];

describe("provider beta policy", () => {
  it("marks every browser scraper as beta", () => {
    for (const provider of BANK_PROVIDERS) {
      if (provider.usesApi) continue;
      expect(provider.beta, `${provider.id} must be beta`).toBe(true);
    }
    expect(SCRAPERS.every((id) => BANK_PROVIDERS.find((p) => p.id === id)?.beta)).toBe(true);
  });

  it("keeps the long-standing Wise API out of beta and the generic openBanking connector in it", () => {
    expect(BANK_PROVIDERS.find((p) => p.id === "wise")?.beta).toBeFalsy();
    expect(BANK_PROVIDERS.find((p) => p.id === "openBanking")?.beta).toBe(true);
  });

  it("gives every provider a badge decision, not an undefined flag", () => {
    for (const provider of BANK_PROVIDERS) {
      expect(typeof provider.beta).toBe("boolean");
    }
  });
});

describe("aggregator registry", () => {
  it("holds every connector that 1.0 adds and marks them beta", () => {
    const ids = AGGREGATOR_REGISTRY.map((provider) => provider.id);
    for (const id of ["financy", "moneytor", "shavve", "paypal", "ibkr", "crypto"]) {
      expect(ids).toContain(id);
      expect(availableAggregators().find((provider) => provider.id === id)?.beta).toBe(true);
    }
  });

  it("describes a real route for every partnership that has one and never invents a connector", () => {
    for (const provider of partnershipAggregators()) {
      expect(provider.status).toBe("partnership");
      expect(provider.note).toBeTruthy();
      expect(["none", "oauth"]).toContain(provider.auth);
    }
    expect(
      AGGREGATOR_REGISTRY.every((provider) =>
        ["available", "partnership", "unsupported"].includes(provider.status),
      ),
    ).toBe(true);
    expect(availableAggregators().every((provider) => provider.docsUrl != null)).toBe(true);
  });
});
