import { describe, expect, it } from "vitest";
import { mapFinancyAccounts, mapFinancyTransaction } from "@/server/financy/sync";

describe("Financy mapping", () => {
  it("keeps the original currency and uses the issuer's ILS charge when present", () => {
    expect(
      mapFinancyTransaction({
        externalId: "t1",
        externalAccountId: "a1",
        connectionId: "c1",
        date: "2026-05-02",
        description: "Amazon",
        amount: -100,
        currency: "usd",
        chargedAmount: -370,
        chargedCurrency: "ils",
        markupFee: 3.5,
        status: "completed",
      }),
    ).toEqual({
      type: "normal",
      identifier: "t1",
      date: "2026-05-02",
      processedDate: "2026-05-02",
      originalAmount: -100,
      originalCurrency: "USD",
      chargedAmount: -370,
      chargedCurrency: "ILS",
      description: "Amazon",
      memo: undefined,
      status: "completed",
      installments: undefined,
    });
  });

  it("does not invent a rate when no charged amount is reported", () => {
    const mapped = mapFinancyTransaction({
      externalId: "t2",
      externalAccountId: "a1",
      connectionId: "c1",
      date: "2026-05-02",
      description: "Local shop",
      amount: -80,
      currency: "ILS",
      status: "pending",
    });
    expect(mapped).toMatchObject({
      chargedAmount: -80,
      chargedCurrency: "ILS",
      originalCurrency: "ILS",
      status: "pending",
    });
  });

  it("keeps installment fields and the merchant as memo", () => {
    const mapped = mapFinancyTransaction({
      externalId: "t3",
      externalAccountId: "a1",
      connectionId: "c1",
      date: "2026-05-02",
      description: "Phone",
      merchant: "Store",
      amount: -300,
      currency: "ILS",
      installmentNumber: 2,
      installmentTotal: 6,
      status: "completed",
    });
    expect(mapped.memo).toBe("Store");
    expect(mapped.installments).toEqual({ number: 2, total: 6 });
  });

  it("uses the masked number as the human account number and keeps the external id", () => {
    expect(
      mapFinancyAccounts([
        {
          externalAccountId: "ext-1",
          connectionId: "c1",
          label: "Checking",
          currency: "ILS",
          kind: "bank",
          maskedNumber: "1234",
          balance: 500,
        },
      ]),
    ).toEqual([
      { externalAccountId: "ext-1", accountNumber: "1234", currency: "ILS", balance: 500 },
    ]);
  });
});
