import { describe, expect, it } from "vitest";
import { PayPalClient, PayPalError } from "@/server/paypal/client";

const base = "https://paypal.test";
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

describe("PayPal client", () => {
  it("authenticates with client credentials and reads balances", async () => {
    const { fn, calls } = mock((url) => {
      if (url.endsWith("/v1/oauth2/token"))
        return json({ access_token: "paypal-token", expires_in: 32400 });
      return json({
        balances: [
          {
            available_balance: { currency_code: "ILS", value: "100.50" },
            total_balance: { currency_code: "ILS", value: "120.50" },
          },
        ],
      });
    });
    const client = new PayPalClient({ clientId: "id", clientSecret: "secret", baseUrl: base }, fn);
    await expect(client.balances()).resolves.toEqual([
      { currency: "ILS", available: 100.5, total: 120.5 },
    ]);
    const tokenCall = calls[0];
    expect((tokenCall.init?.headers as Record<string, string>).Authorization).toMatch(/^Basic /);
    expect(calls[1].init?.headers).toMatchObject({ Authorization: "Bearer paypal-token" });
  });

  it("splits a long range into 31-day windows and pages each window", async () => {
    let transactionCalls = 0;
    const { fn, calls } = mock((url) => {
      if (url.endsWith("/v1/oauth2/token")) return json({ access_token: "t", expires_in: 3600 });
      transactionCalls += 1;
      if (transactionCalls === 1)
        return json({
          total_pages: 2,
          transaction_details: [
            {
              transaction_info: {
                transaction_id: "p1",
                transaction_initiation_date: "2026-01-05T10:00:00Z",
                transaction_amount: { currency_code: "USD", value: "-12.00" },
                fee_amount: { currency_code: "USD", value: "-0.50" },
                transaction_status: "S",
                transaction_subject: "Shop",
              },
            },
          ],
        });
      return json({ total_pages: 2, transaction_details: [] });
    });
    const client = new PayPalClient({ clientId: "id", clientSecret: "secret", baseUrl: base }, fn);
    const rows = await client.transactions("2026-01-01", "2026-03-15");

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "p1",
      date: "2026-01-05",
      amount: -12,
      fee: -0.5,
      currency: "USD",
      status: "completed",
    });
    const transactionUrls = calls.filter((call) => call.url.includes("/v1/reporting/transactions"));
    // Three 31-day windows, each stopping at the empty second page.
    expect(transactionUrls).toHaveLength(4);
    expect(transactionUrls[0].url).toContain("page_size=500");
  });

  it("maps auth and rate-limit failures", async () => {
    const clientFor = (status: number, headers: Record<string, string> = {}) =>
      new PayPalClient(
        { clientId: "id", clientSecret: "secret", baseUrl: base },
        mock((url) =>
          url.endsWith("/v1/oauth2/token")
            ? json({ access_token: "t", expires_in: 3600 })
            : json({ error: "nope" }, status, headers),
        ).fn,
      );
    await expect(clientFor(401).balances()).rejects.toMatchObject({ code: "unauthorized" });
    await expect(clientFor(429, { "retry-after": "60" }).balances()).rejects.toMatchObject({
      code: "rate_limit",
      retryAfterMs: 60_000,
    });
  });

  it("rejects missing credentials", () => {
    expect(() => new PayPalClient({ clientId: "", clientSecret: "" })).toThrow(PayPalError);
  });
});
