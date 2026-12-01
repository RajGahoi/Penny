import { describe, expect, it } from "vitest";
import {
  activityToRow,
  connectWise,
  parseActivityAmount,
  rateOn,
  rowsToAccounts,
} from "@/server/wise/client";
import { parseWiseDate, parseWiseStatement } from "@/lib/wise-statement";

describe("rateOn", () => {
  const series = [
    { day: "2026-01-01", rate: 4 },
    { day: "2026-01-03", rate: 4.2 },
  ];
  it("uses the day's rate or the last before it", () => {
    expect(rateOn(series, "2026-01-01")).toBe(4);
    expect(rateOn(series, "2026-01-02")).toBe(4);
    expect(rateOn(series, "2026-01-05")).toBe(4.2);
  });
  it("falls back to the earliest rate, or null with none", () => {
    expect(rateOn(series, "2025-12-31")).toBe(4);
    expect(rateOn([], "2026-01-01")).toBeNull();
  });
});

describe("parseActivityAmount", () => {
  it("reads money out as negative and <positive> or + as money in", () => {
    expect(parseActivityAmount("12.50 EUR")).toEqual({ amount: -12.5, currency: "EUR" });
    expect(parseActivityAmount("1,234 USD")).toEqual({ amount: -1234, currency: "USD" });
    expect(parseActivityAmount("<positive>+ 100 EUR</positive>")).toEqual({
      amount: 100,
      currency: "EUR",
    });
    expect(parseActivityAmount("+ 5 ILS")).toEqual({ amount: 5, currency: "ILS" });
    expect(parseActivityAmount("150 JPY", "<positive>Received</positive>")).toEqual({
      amount: 150,
      currency: "JPY",
    });
  });
  it("rejects empty or zero amounts", () => {
    expect(parseActivityAmount(undefined)).toBeNull();
    expect(parseActivityAmount("0 EUR")).toBeNull();
    expect(parseActivityAmount("hello")).toBeNull();
  });
});

describe("activityToRow", () => {
  const base = { createdOn: "2026-01-05T08:00:00.000Z", status: "COMPLETED", type: "CARD_PAYMENT" };
  it("maps a card payment with a statement-style identifier", () => {
    expect(
      activityToRow({
        ...base,
        title: "<strong>Cafe</strong>",
        description: "Card ending 1234",
        primaryAmount: "4.20 EUR",
        resource: { type: "CARD_TRANSACTION", id: 99 },
      }),
    ).toEqual({
      date: base.createdOn,
      amount: -4.2,
      currency: "EUR",
      description: "Cafe",
      memo: "Card ending 1234",
      identifier: "CARD_TRANSACTION-99",
      status: "completed",
    });
  });
  it("takes an incoming sign from the title even when the amount has none", () => {
    expect(
      activityToRow({
        ...base,
        title: "<positive>Received from Dana</positive>",
        primaryAmount: "150 JPY",
      }),
    ).toMatchObject({ amount: 150, currency: "JPY" });
  });
  it("marks in-progress activity pending and skips cancelled, checks and own conversions", () => {
    expect(
      activityToRow({ ...base, status: "IN_PROGRESS", title: "X", primaryAmount: "1 EUR" })?.status,
    ).toBe("pending");
    expect(
      activityToRow({ ...base, status: "CANCELLED", title: "X", primaryAmount: "1 EUR" }),
    ).toBeNull();
    expect(
      activityToRow({ ...base, type: "CARD_CHECK", title: "X", primaryAmount: "1 EUR" }),
    ).toBeNull();
    expect(
      activityToRow({ ...base, type: "CONVERSION", title: "X", primaryAmount: "1 EUR" }),
    ).toBeNull();
  });
});

describe("rowsToAccounts", () => {
  it("groups by currency and converts the charge to ILS at the day's rate", () => {
    const accounts = rowsToAccounts(
      [
        {
          date: "2026-01-02",
          amount: -10.5,
          currency: "EUR",
          description: "Cafe",
          status: "completed",
        },
        {
          date: "2026-01-02",
          amount: 100,
          currency: "ILS",
          description: "Dana",
          status: "completed",
        },
      ],
      new Map([["EUR", [{ day: "2026-01-01", rate: 4 }]]]),
    );
    expect(accounts.get("EUR")?.[0]).toMatchObject({
      originalAmount: -10.5,
      originalCurrency: "EUR",
      chargedAmount: -42,
      chargedCurrency: "ILS",
    });
    expect(accounts.get("ILS")?.[0]).toMatchObject({ chargedAmount: 100 });
  });
  it("fails without a rate rather than storing a foreign amount as shekels", () => {
    expect(() =>
      rowsToAccounts(
        [{ date: "2026-01-02", amount: 1, currency: "USD", description: "x", status: "completed" }],
        new Map(),
      ),
    ).toThrow(/rate/);
  });
});

describe("parseWiseDate", () => {
  it("reads Wise's date layouts", () => {
    expect(parseWiseDate("2024-01-05 10:22:33")).toBe("2024-01-05");
    expect(parseWiseDate("05-01-2024")).toBe("2024-01-05");
    expect(parseWiseDate("05/01/2024 10:22")).toBe("2024-01-05");
    expect(parseWiseDate("31-02-2024")).toBeNull();
    expect(parseWiseDate("")).toBeNull();
  });
});

describe("parseWiseStatement", () => {
  it("reads the all-transactions export, with fees on money out and conversions skipped", () => {
    const table = [
      [
        "ID",
        "Status",
        "Direction",
        "Created on",
        "Finished on",
        "Source fee amount",
        "Source fee currency",
        "Target fee amount",
        "Target fee currency",
        "Source name",
        "Source amount (after fees)",
        "Source currency",
        "Target name",
        "Target amount (after fees)",
        "Target currency",
        "Exchange rate",
        "Reference",
      ],
      [
        "TRANSFER-1",
        "COMPLETED",
        "OUT",
        "2024-01-05 10:00:00",
        "2024-01-05 11:00:00",
        "1.5",
        "EUR",
        "",
        "",
        "Me",
        "98.5",
        "EUR",
        "Landlord",
        "98.5",
        "EUR",
        "1",
        "Rent",
      ],
      [
        "TRANSFER-2",
        "COMPLETED",
        "IN",
        "2024-01-06 10:00:00",
        "",
        "",
        "",
        "",
        "",
        "Employer",
        "500",
        "USD",
        "Me",
        "500",
        "USD",
        "1",
        "",
      ],
      [
        "BALANCE-3",
        "COMPLETED",
        "NEUTRAL",
        "2024-01-07 10:00:00",
        "",
        "",
        "",
        "",
        "",
        "Me",
        "100",
        "EUR",
        "Me",
        "420",
        "ILS",
        "4.2",
        "",
      ],
      [
        "TRANSFER-4",
        "CANCELLED",
        "OUT",
        "2024-01-08 10:00:00",
        "",
        "",
        "",
        "",
        "",
        "Me",
        "10",
        "EUR",
        "X",
        "10",
        "EUR",
        "1",
        "",
      ],
    ];
    const s = parseWiseStatement(table)!;
    expect(s.format).toBe("history");
    expect(s.skipped).toBe(2);
    expect(s.rows).toEqual([
      {
        date: "2024-01-05",
        amount: -100,
        currency: "EUR",
        description: "Landlord",
        memo: "Rent",
        identifier: "TRANSFER-1",
        status: "completed",
      },
      {
        date: "2024-01-06",
        amount: 500,
        currency: "USD",
        description: "Employer",
        memo: undefined,
        identifier: "TRANSFER-2",
        status: "completed",
      },
    ]);
  });

  it("reads a balance statement, preferring the merchant or payee as the description", () => {
    const table = [
      [
        "TransferWise ID",
        "Date",
        "Amount",
        "Currency",
        "Description",
        "Payment Reference",
        "Running Balance",
        "Exchange From",
        "Exchange To",
        "Exchange Rate",
        "Payer Name",
        "Payee Name",
        "Payee Account Number",
        "Merchant",
        "Card Last Four Digits",
        "Card Holder Full Name",
        "Attachment",
        "Note",
        "Total fees",
      ],
      [
        "CARD-11",
        "05-01-2024",
        "-4.20",
        "EUR",
        "Card transaction of 4.20 EUR issued by Cafe",
        "",
        "95.80",
        "",
        "",
        "",
        "",
        "",
        "",
        "Cafe",
        "1234",
        "",
        "",
        "",
        "0.00",
      ],
      [
        "BALANCE-12",
        "06-01-2024",
        "-100.00",
        "EUR",
        "Converted 100.00 EUR to 420.00 ILS",
        "",
        "0",
        "EUR",
        "ILS",
        "4.2",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "0",
      ],
      [
        "TRANSFER-13",
        "07-01-2024",
        "50.00",
        "EUR",
        "Received money from Dana",
        "gift",
        "50",
        "",
        "",
        "",
        "Dana",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "0",
      ],
    ];
    const s = parseWiseStatement(table)!;
    expect(s.format).toBe("balance");
    expect(s.skipped).toBe(1);
    expect(s.rows.map((r) => [r.identifier, r.date, r.amount, r.description])).toEqual([
      ["CARD-11", "2024-01-05", -4.2, "Cafe"],
      ["TRANSFER-13", "2024-01-07", 50, "Dana"],
    ]);
    expect(s.rows[1].memo).toBe("Received money from Dana · gift");
  });

  it("returns null for files that are not Wise exports", () => {
    expect(
      parseWiseStatement([
        ["תאריך", "תיאור", "סכום"],
        ["01/01/2024", "x", "1"],
      ]),
    ).toBeNull();
    expect(parseWiseStatement([])).toBeNull();
  });
});

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), { status: 200, ...init });
}

describe("connectWise", () => {
  const now = new Date("2026-01-10T00:00:00Z");
  const start = new Date("2026-01-01T00:00:00Z");

  function fakeWise(opts: { feed?: "ok" | "refused"; pages?: boolean } = {}) {
    const calls: { path: string; headers: Record<string, string> }[] = [];
    const fetchImpl = (async (input: string | URL, init?: RequestInit) => {
      const path = String(input).replace("https://api.wise.com", "");
      calls.push({ path, headers: (init?.headers ?? {}) as Record<string, string> });
      if (path === "/v2/profiles") return json([{ id: 7, type: "PERSONAL" }]);
      if (path.startsWith("/v4/profiles/7/balances")) {
        return json([
          { id: 1, currency: "EUR", type: "STANDARD", amount: { value: 50, currency: "EUR" } },
          { id: 2, currency: "USD", type: "STANDARD", amount: { value: 0, currency: "USD" } },
        ]);
      }
      if (path.startsWith("/v1/rates"))
        return json([{ rate: 4, source: "EUR", target: "ILS", time: "2026-01-01T00:00:00+0000" }]);
      if (path.startsWith("/v1/profiles/7/activities")) {
        if (opts.feed === "refused") return new Response("", { status: 403 });
        const second = path.includes("nextCursor=c2");
        return json({
          cursor: opts.pages && !second ? "c2" : null,
          activities: [
            {
              id: second ? "a2" : "a1",
              type: "CARD_PAYMENT",
              status: "COMPLETED",
              title: second ? "Bakery" : "Coffee",
              primaryAmount: "5 EUR",
              createdOn: second ? "2026-01-06T08:00:00Z" : "2026-01-05T08:00:00Z",
            },
          ],
        });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;
    return { calls, fetchImpl };
  }

  it("returns every balance, zero included, with its activity in shekels", async () => {
    const { fetchImpl, calls } = fakeWise({ pages: true });
    const result = await connectWise({ apiToken: "tok" }, start, { fetchImpl, now });
    expect(result.success).toBe(true);
    expect(result.accounts.map((a) => [a.accountNumber, a.balance])).toEqual([
      ["EUR", 200],
      ["USD", 0],
    ]);
    expect(result.accounts[0]).toMatchObject({ balanceOnly: undefined, skipDriftCheck: true });
    expect(result.accounts[0].transactions.map((t) => [t.description, t.chargedAmount])).toEqual([
      ["Coffee", -20],
      ["Bakery", -20],
    ]);
    expect(calls[0].headers.Authorization).toBe("Bearer tok");
  });

  it("falls back to balances only when Wise refuses the activity feed", async () => {
    const { fetchImpl } = fakeWise({ feed: "refused" });
    const result = await connectWise({ apiToken: "tok" }, start, { fetchImpl, now });
    expect(result.success).toBe(true);
    expect(result.accounts[0]).toEqual({
      accountNumber: "EUR",
      balance: 200,
      balanceOnly: true,
      skipDriftCheck: true,
      transactions: [],
    });
  });

  it("fails instead of saving part of the history when the feed never ends", async () => {
    const endless = (async (input: string | URL) => {
      const path = String(input).replace("https://api.wise.com", "");
      if (path === "/v2/profiles") return json([{ id: 7, type: "PERSONAL" }]);
      if (path.startsWith("/v4/")) return json([]);
      if (path.startsWith("/v1/profiles/7/activities")) {
        return json({
          cursor: "next",
          activities: [
            {
              id: "x",
              type: "CARD_PAYMENT",
              status: "COMPLETED",
              title: "t",
              primaryAmount: "1 ILS",
              createdOn: "2026-01-05T00:00:00Z",
            },
          ],
        });
      }
      return json([]);
    }) as typeof fetch;
    const result = await connectWise({ apiToken: "tok" }, start, { fetchImpl: endless, now });
    expect(result.success).toBe(false);
    expect(result.errorMessage).toMatch(/more than 100 pages/);
  });

  it("fails clearly on a rejected token", async () => {
    const fetchImpl = (async () => new Response("", { status: 401 })) as typeof fetch;
    const result = await connectWise({ apiToken: "bad" }, start, { fetchImpl, now });
    expect(result).toMatchObject({ success: false });
    expect(result.errorMessage).toMatch(/401/);
  });

  it("requires a token", async () => {
    const result = await connectWise({}, start, { now });
    expect(result.errorMessage).toMatch(/token is missing/);
  });
});
