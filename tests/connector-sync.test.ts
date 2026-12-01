import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/lib/external-identity", () => ({
  linkExternalAccount: vi.fn((input: { source: string }) => ({
    account: { id: 1, number: `${input.source}-1`, provider: input.source },
    link: { id: 1 },
  })),
}));
vi.mock("@/server/lib/date-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/lib/date-utils")>()),
  israelToday: () => "2026-05-31",
}));

import { connectCrypto } from "@/server/crypto/sync";
import { connectFinancy } from "@/server/financy/sync";
import { connectIbkr } from "@/server/ibkr/sync";
import { connectMoneytor } from "@/server/moneytor/sync";
import { connectPayPal } from "@/server/paypal/sync";
import { connectShavve } from "@/server/shavve/sync";
import { ShavveClient } from "@/server/shavve/client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/plain" } });

let handler: (url: string, init?: RequestInit) => Response;
const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) =>
  handler(String(input), init)) as typeof fetch;

beforeEach(() => {
  handler = () => json({}, 404);
});

describe("connector sync adapters", () => {
  it("syncs Financy accounts and transactions", async () => {
    handler = (url) => {
      if (url.endsWith("/oauth/token")) return json({ access_token: "t", expires_in: 60 });
      if (url.endsWith("/v2/connections"))
        return json({ connections: [{ id: "c1", status: "active" }] });
      if (url.includes("/v2/data/accounts"))
        return json({
          accounts: [
            { id: "a1", connectionId: "c1", name: "Checking", currency: "ILS", type: "bank" },
          ],
        });
      return json({
        transactions: [
          {
            id: "t1",
            accountId: "a1",
            date: "2026-05-02",
            description: "Shop",
            amount: -10,
            currency: "ILS",
            status: "completed",
          },
        ],
      });
    };
    const result = await connectFinancy(
      1,
      { clientId: "id", clientSecret: "secret" },
      new Date("2026-05-01"),
      fetchImpl,
    );
    expect(result.success).toBe(true);
    expect(result.accounts[0].transactions).toHaveLength(1);
  });

  it("returns a clear message when Financy has no connections", async () => {
    handler = (url) =>
      url.endsWith("/oauth/token")
        ? json({ access_token: "t", expires_in: 60 })
        : json({ connections: [] });
    const result = await connectFinancy(
      1,
      { clientId: "id", clientSecret: "secret" },
      new Date("2026-05-01"),
      fetchImpl,
    );
    expect(result).toMatchObject({ success: false });
  });

  it("syncs Moneytor assets and transactions", async () => {
    handler = (url) => {
      if (url.includes("/api/v1/assets"))
        return json({
          assets: [
            { id: "m1", kind: "bank", name: "Checking", currency: "ILS", value: 100 },
            { id: "m2", kind: "card", name: "Card", currency: "ILS", value: -50 },
            { id: "m3", kind: "other", name: "Other", currency: "ILS", value: 10 },
          ],
        });
      if (url.includes("/api/v1/transactions"))
        return json({
          transactions: [
            {
              id: "mt1",
              assetId: "m1",
              date: "2026-05-02",
              description: "Shop",
              amount: -10,
              currency: "ILS",
            },
          ],
        });
      return json({});
    };
    const result = await connectMoneytor(1, { apiToken: "t" }, new Date("2026-05-01"), fetchImpl);
    expect(result.success).toBe(true);
    expect(result.accounts[0].transactions).toHaveLength(1);
  });

  it("syncs PayPal balances and transactions", async () => {
    handler = (url) => {
      if (url.endsWith("/v1/oauth2/token")) return json({ access_token: "t", expires_in: 3600 });
      if (url.includes("/v1/reporting/balances"))
        return json({
          balances: [
            {
              available_balance: { currency_code: "ILS", value: "100" },
              total_balance: { currency_code: "ILS", value: "100" },
            },
          ],
        });
      return json({
        total_pages: 1,
        transaction_details: [
          {
            transaction_info: {
              transaction_id: "p1",
              transaction_initiation_date: "2026-05-02T00:00:00Z",
              transaction_amount: { currency_code: "ILS", value: "-10" },
              transaction_status: "S",
              transaction_subject: "Shop",
            },
          },
          {
            transaction_info: {
              transaction_id: "p2",
              transaction_initiation_date: "2026-05-03T00:00:00Z",
              transaction_amount: { currency_code: "USD", value: "-5" },
              transaction_status: "S",
              transaction_subject: "Shop USD",
            },
          },
        ],
      });
    };
    const result = await connectPayPal(
      1,
      { clientId: "id", clientSecret: "secret" },
      new Date("2026-05-01"),
      fetchImpl,
    );
    expect(result.success).toBe(true);
    expect(result.accounts[0].transactions).toHaveLength(1);
  });

  it("syncs IBKR cash and positions", async () => {
    const xml = `<FlexQueryResponse><FlexStatements><FlexStatement>
<Trades></Trades><Positions><Position><symbol>AAPL</symbol><position>1</position><markPrice>100</markPrice><positionValue>100</positionValue><currency>USD</currency></Position></Positions>
<CashTransactions><CashTransaction><dateTime>20260502</dateTime><amount>50</amount><currency>USD</currency><type>Dividend</type></CashTransaction></CashTransactions>
</FlexStatement></FlexStatements></FlexQueryResponse>`;
    handler = (url) =>
      url.includes("/SendRequest")
        ? text("<FlexQueryResponse><ReferenceCode>r1</ReferenceCode></FlexQueryResponse>")
        : text(xml);
    const result = await connectIbkr(
      1,
      { flexToken: "t", queryId: "q" },
      new Date("2026-05-01"),
      fetchImpl,
    );
    expect(result.success).toBe(true);
    expect(result.securities).toHaveLength(1);
  });

  it("syncs crypto balances as securities", async () => {
    handler = () =>
      json({ canWithdraw: false, balances: [{ asset: "BTC", free: "1", locked: "0" }] });
    const result = await connectCrypto(
      1,
      { exchange: "binance", apiKey: "k", apiSecret: "s" },
      new Date("2026-05-01"),
      fetchImpl,
    );
    expect(result.success).toBe(true);
    expect(result.securities?.[0].symbol).toBe("BTC");
  });

  it("returns a failed result on provider errors", async () => {
    handler = () => json({ error: "no" }, 401);
    expect(
      (await connectFinancy(1, { clientId: "id", clientSecret: "secret" }, new Date(), fetchImpl))
        .success,
    ).toBe(false);
    expect((await connectMoneytor(1, { apiToken: "t" }, new Date(), fetchImpl)).success).toBe(
      false,
    );
    expect(
      (await connectPayPal(1, { clientId: "id", clientSecret: "secret" }, new Date(), fetchImpl))
        .success,
    ).toBe(false);
    expect(
      (await connectIbkr(1, { flexToken: "t", queryId: "q" }, new Date(), fetchImpl)).success,
    ).toBe(false);
    const cryptoFetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect(
      (
        await connectCrypto(
          1,
          { exchange: "binance", apiKey: "k", apiSecret: "s" },
          new Date(),
          cryptoFetch,
        )
      ).success,
    ).toBe(false);
    const offlineFetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect((await connectMoneytor(1, { apiToken: "t" }, new Date(), offlineFetch)).success).toBe(
      false,
    );
    expect(
      (await connectPayPal(1, { clientId: "i", clientSecret: "s" }, new Date(), offlineFetch))
        .success,
    ).toBe(false);
    const shavveFetch = offlineFetch;
    expect(
      (
        await connectShavve(
          1,
          { endpoint: "https://mcp.test", apiToken: "k" },
          new Date(),
          shavveFetch,
        )
      ).success,
    ).toBe(false);
  });

  it("returns a failed result for empty provider payloads", async () => {
    handler = (url) =>
      url.endsWith("/v1/oauth2/token") || url.endsWith("/oauth/token")
        ? json({ access_token: "t", expires_in: 60 })
        : json({ assets: [], balances: [], transaction_details: [], connections: [] });
    expect((await connectMoneytor(1, { apiToken: "t" }, new Date(), fetchImpl)).success).toBe(
      false,
    );
    expect(
      (await connectPayPal(1, { clientId: "i", clientSecret: "s" }, new Date(), fetchImpl)).success,
    ).toBe(false);
    const denied = (async () => json({ error: "no" }, 401)) as typeof fetch;
    expect(
      (await connectShavve(1, { endpoint: "https://mcp.test", apiToken: "k" }, new Date(), denied))
        .success,
    ).toBe(false);
  });

  it("returns a failed crypto result for empty balances and exchange errors", async () => {
    handler = () => json({ canWithdraw: false, balances: [] });
    expect(
      (
        await connectCrypto(
          1,
          { exchange: "binance", apiKey: "k", apiSecret: "s" },
          new Date(),
          fetchImpl,
        )
      ).success,
    ).toBe(false);
    handler = () => json({ error: "no" }, 401);
    expect(
      (
        await connectCrypto(
          1,
          { exchange: "binance", apiKey: "k", apiSecret: "s" },
          new Date(),
          fetchImpl,
        )
      ).success,
    ).toBe(false);
  });

  it("handles an unexpected Shavve error", async () => {
    const spy = vi
      .spyOn(ShavveClient.prototype, "netWorth")
      .mockRejectedValueOnce(new Error("boom"));
    const result = await connectShavve(
      1,
      { endpoint: "https://mcp.test", apiToken: "k" },
      new Date(),
      fetchImpl,
    );
    expect(result).toMatchObject({ success: false });
    spy.mockRestore();
  });

  it("explains Shavve's summary-only MCP", async () => {
    handler = () =>
      json({
        jsonrpc: "2.0",
        id: 1,
        result: { content: [{ type: "text", text: JSON.stringify({ netWorth: 1 }) }] },
      });
    const result = await connectShavve(
      1,
      { endpoint: "https://mcp.test", apiToken: "k" },
      new Date(),
      fetchImpl,
    );
    expect(result).toMatchObject({ success: false });
  });
});
