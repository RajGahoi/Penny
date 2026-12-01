import { describe, expect, it } from "vitest";
import { MoneytorClient, MoneytorError } from "@/server/moneytor/client";

const base = "https://moneytor.test";
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

function mock(handler: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(url, init);
  };
  return { fn: fn as typeof fetch, calls };
}

describe("Moneytor client", () => {
  it("sends the personal bearer token and maps assets", async () => {
    const { fn, calls } = mock(() =>
      json({
        assets: [
          {
            id: 7,
            kind: "BANK",
            name: "Checking",
            currency: "ils",
            value: 2500,
            openfinance_asset_id: "oa-7",
            openfinance_connection_id: "oc-1",
          },
        ],
      }),
    );
    const client = new MoneytorClient({ token: "personal-token", baseUrl: base }, fn);
    await expect(client.assets()).resolves.toEqual([
      {
        id: "7",
        kind: "bank",
        name: "Checking",
        currency: "ILS",
        value: 2500,
        openfinanceAssetId: "oa-7",
        connectionId: "oc-1",
      },
    ]);
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe(
      "Bearer personal-token",
    );
  });

  it("pages transactions until a short page", async () => {
    const offsets: string[] = [];
    const { fn } = mock((url) => {
      const offset = new URL(url).searchParams.get("offset") ?? "0";
      offsets.push(offset);
      return offset === "0"
        ? json({
            transactions: [
              {
                id: "t1",
                assetId: "a1",
                date: "2026-05-01",
                description: "Shop",
                amount: -10,
                currency: "ILS",
                status: "completed",
              },
            ],
          })
        : json({ transactions: [] });
    });
    const client = new MoneytorClient({ token: "t", baseUrl: base }, fn);
    const result = await client.allTransactions({
      from: "2026-05-01",
      to: "2026-05-31",
      pageSize: 1,
    });
    expect(result).toMatchObject({ truncated: false });
    expect(result.transactions.map((row) => row.id)).toEqual(["t1"]);
    expect(offsets).toEqual(["0", "1"]);
  });

  it("maps token expiry, premium and rate limits", async () => {
    const clientFor = (status: number, body: unknown, headers?: Record<string, string>) =>
      new MoneytorClient({ token: "t", baseUrl: base }, mock(() => json(body, status, headers)).fn);
    await expect(clientFor(401, { error: "api_token_expired" }).assets()).rejects.toMatchObject({
      code: "token_expired",
    });
    await expect(clientFor(403, { error: "premium_required" }).assets()).rejects.toMatchObject({
      code: "premium",
    });
    await expect(
      clientFor(429, { error: "slow_down" }, { "retry-after": "120" }).assets(),
    ).rejects.toMatchObject({ code: "rate_limit", retryAfterMs: 120_000 });
  });

  it("reads asset worth and insurance summaries", async () => {
    const { fn, calls } = mock((url) =>
      url.includes("assetWorth") ? json({ total: 100 }) : json({ insurance: [{ id: "i1" }] }),
    );
    const client = new MoneytorClient({ token: "t", baseUrl: base }, fn);
    await expect(client.assetWorth()).resolves.toEqual({ total: 100 });
    await expect(client.insurance()).resolves.toEqual([{ id: "i1" }]);
    expect(calls.map((call) => call.url)).toEqual([
      `${base}/api/v1/assetWorth`,
      `${base}/api/v1/insurance`,
    ]);
  });

  it("maps charged amounts and pending status", async () => {
    const { fn } = mock(() =>
      json({
        transactions: [
          {
            id: "t1",
            assetId: "a1",
            date: "2026-05-01",
            description: "Shop",
            originalAmount: { amount: -10, currency: "usd" },
            chargedAmount: { amount: -37, currency: "ils" },
            status: "pending",
          },
        ],
      }),
    );
    const client = new MoneytorClient({ token: "t", baseUrl: base }, fn);
    await expect(client.transactions({ from: "2026-05-01", to: "2026-05-31" })).resolves.toEqual([
      {
        id: "t1",
        assetId: "a1",
        date: "2026-05-01",
        description: "Shop",
        amount: -10,
        currency: "USD",
        chargedAmount: -37,
        chargedCurrency: "ILS",
        status: "pending",
        memo: null,
      },
    ]);
  });

  it("requires a token", () => {
    expect(() => new MoneytorClient({ token: "" })).toThrow(MoneytorError);
  });
});
