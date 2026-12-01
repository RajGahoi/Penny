import { describe, expect, it } from "vitest";
import { FinancyClient, FinancyError } from "@/server/financy/client";

const base = "https://financy.test";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

function mockFetch(
  handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>,
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(url, init);
  };
  return { fn: fn as typeof fetch, calls };
}

describe("Financy client", () => {
  it("uses client credentials and reads connections and accounts", async () => {
    const { fn, calls } = mockFetch((url) => {
      if (url.endsWith("/oauth/token")) return json({ access_token: "token-1", expires_in: 3600 });
      if (url.endsWith("/v2/connections"))
        return json({
          connections: [
            {
              id: "c1",
              institutionName: "Bank Hapoalim",
              status: "active",
              lastFetchedAt: "2026-05-01",
            },
          ],
        });
      return json({
        accounts: [
          {
            id: "a1",
            connectionId: "c1",
            name: "Checking",
            currency: "ils",
            type: "bank",
            maskedNumber: "1234",
            balance: { amount: 1500.5, currency: "ILS" },
          },
        ],
      });
    });
    const client = new FinancyClient({ clientId: "id", clientSecret: "secret", baseUrl: base }, fn);

    await expect(client.listConnections()).resolves.toEqual([
      {
        id: "c1",
        institution: "Bank Hapoalim",
        status: "active",
        expiresAt: null,
        lastFetchedAt: "2026-05-01",
      },
    ]);
    const accounts = await client.listAccounts("c1");
    expect(accounts).toMatchObject([
      {
        externalAccountId: "a1",
        connectionId: "c1",
        label: "Checking",
        currency: "ILS",
        kind: "bank",
        maskedNumber: "1234",
        balance: 1500.5,
      },
    ]);

    const tokenCall = calls.find((call) => call.url.endsWith("/oauth/token"))!;
    expect(
      String(
        tokenCall.init?.headers && (tokenCall.init.headers as Record<string, string>).Authorization,
      ),
    ).toMatch(/^Basic /);
    const dataCall = calls.find((call) => call.url.includes("/v2/data/accounts"))!;
    expect((dataCall.init?.headers as Record<string, string>).Authorization).toBe("Bearer token-1");
    expect(dataCall.url).toContain("connectionId=c1");
  });

  it("refreshes once after a 401 and retries the same request", async () => {
    let dataCalls = 0;
    const { fn, calls } = mockFetch((url) => {
      if (url.endsWith("/oauth/token"))
        return json({ access_token: `token-${calls.length}`, expires_in: 60 });
      dataCalls += 1;
      return dataCalls === 1 ? json({ error: "expired" }, 401) : json({ connections: [] });
    });
    const client = new FinancyClient({ clientId: "id", clientSecret: "secret", baseUrl: base }, fn);
    await expect(client.listConnections()).resolves.toEqual([]);
    expect(dataCalls).toBe(2);
    expect(calls.filter((call) => call.url.endsWith("/oauth/token"))).toHaveLength(2);
  });

  it("maps plan, payment and lock errors to distinct codes", async () => {
    const clientFor = (status: number, body: unknown) =>
      new FinancyClient(
        { clientId: "id", clientSecret: "secret", baseUrl: base },
        mockFetch((url) =>
          url.endsWith("/oauth/token")
            ? json({ access_token: "t", expires_in: 60 })
            : json(body, status),
        ).fn,
      );
    for (const [status, body, code] of [
      [403, { code: "NOT_AVAILABLE_ON_PLAN" }, "plan"],
      [402, { error: "payment required" }, "payment"],
      [409, { error: "connection expired" }, "connection"],
      [423, { error: "locked" }, "locked"],
      [500, { error: "boom" }, "unavailable"],
    ] as const) {
      const client = clientFor(status, body);
      await expect(client.listConnections()).rejects.toMatchObject({ code });
    }
  });

  it("walks transaction pages and maps original and charged amounts", async () => {
    let page = 0;
    const { fn, calls } = mockFetch((url) => {
      if (url.endsWith("/oauth/token")) return json({ access_token: "t", expires_in: 60 });
      page += 1;
      return page === 1
        ? json({
            transactions: [
              {
                id: "t1",
                accountId: "a1",
                connectionId: "c1",
                date: "2026-05-02",
                description: "Shop",
                originalAmount: { amount: -100, currency: "USD" },
                chargedAmount: { amount: -370, currency: "ILS" },
                markupFee: 3.5,
                status: "completed",
              },
            ],
            pagination: { nextPage: "page-2" },
          })
        : json({
            transactions: [
              {
                id: "t2",
                accountId: "a1",
                date: "2026-05-03",
                description: "Refund",
                amount: 20,
                currency: "ILS",
                status: "pending",
              },
            ],
            pagination: { nextPage: null },
          });
    });
    const client = new FinancyClient({ clientId: "id", clientSecret: "secret", baseUrl: base }, fn);
    const rows = await client.listTransactions({ from: "2026-05-01", to: "2026-05-31" });

    expect(rows.map((row) => row.externalId)).toEqual(["t1", "t2"]);
    expect(rows[0]).toMatchObject({
      amount: -100,
      currency: "USD",
      chargedAmount: -370,
      chargedCurrency: "ILS",
      markupFee: 3.5,
      status: "completed",
    });
    expect(rows[1]).toMatchObject({ amount: 20, currency: "ILS", status: "pending" });
    expect(calls.some((call) => call.url.includes("nextPage=page-2"))).toBe(true);
  });

  it("rejects a client without credentials", () => {
    expect(() => new FinancyClient({ clientId: "", clientSecret: "" })).toThrow(FinancyError);
  });
});
