import { describe, expect, it } from "vitest";
import { IbkrClient, IbkrError, parseFlexStatement } from "@/server/ibkr/client";

const statementXml = `<FlexQueryResponse>
 <FlexStatements><FlexStatement>
  <Trades>
   <Trade>
    <assetCategory>STK</assetCategory>
    <symbol>AAPL</symbol>
    <tradeDate>20260502</tradeDate>
    <quantity>10</quantity>
    <tradePrice>180.5</tradePrice>
    <netCash>-1805</netCash>
    <currency>USD</currency>
    <buySell>BUY</buySell>
    <description>Apple Inc</description>
   </Trade>
  </Trades>
  <Positions>
   <Position>
    <assetCategory>STK</assetCategory>
    <symbol>AAPL</symbol>
    <position>10</position>
    <markPrice>190</markPrice>
    <positionValue>1900</positionValue>
    <currency>USD</currency>
    <description>Apple Inc</description>
   </Position>
  </Positions>
  <CashTransactions>
   <CashTransaction>
    <dateTime>20260502</dateTime>
    <amount>100</amount>
    <currency>USD</currency>
    <type>Dividends</type>
   </CashTransaction>
  </CashTransactions>
  <EquitySummaryByReportDateInBase><total>250000</total></EquitySummaryByReportDateInBase>
 </FlexStatement></FlexStatements>
</FlexQueryResponse>`;

const xml = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/xml" } });

describe("IBKR Flex", () => {
  it("parses trades, positions, cash and NAV from Flex XML", () => {
    expect(parseFlexStatement(statementXml)).toEqual({
      trades: [
        {
          symbol: "AAPL",
          date: "2026-05-02",
          quantity: 10,
          price: 180.5,
          amount: -1805,
          currency: "USD",
          side: "BUY",
          description: "Apple Inc",
          assetClass: "STK",
        },
      ],
      positions: [
        {
          symbol: "AAPL",
          quantity: 10,
          price: 190,
          value: 1900,
          currency: "USD",
          assetClass: "STK",
          description: "Apple Inc",
        },
      ],
      cash: [{ date: "2026-05-02", amount: 100, currency: "USD", description: "Dividends" }],
      nav: 250000,
    });
  });

  it("sends the Flex request and follows the reference code", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      return url.includes("/SendRequest")
        ? xml("<FlexQueryResponse><ReferenceCode>123456</ReferenceCode></FlexQueryResponse>")
        : xml(statementXml);
    }) as typeof fetch;
    const client = new IbkrClient(
      { flexToken: "token", queryId: "42", baseUrl: "https://ibkr.test" },
      fetchImpl,
    );
    const statement = await client.fetchStatement();
    expect(statement.positions[0].symbol).toBe("AAPL");
    expect(calls[0]).toContain("t=token");
    expect(calls[0]).toContain("q=42");
    expect(calls[1]).toContain("q=123456");
  });

  it("retries while a statement is not ready and rejects a missing reference", async () => {
    let getCalls = 0;
    const pending = new IbkrClient(
      { flexToken: "token", queryId: "42", baseUrl: "https://ibkr.test" },
      (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/SendRequest"))
          return new Response(
            "<FlexQueryResponse><ReferenceCode>r1</ReferenceCode></FlexQueryResponse>",
          );
        getCalls += 1;
        return getCalls === 1
          ? new Response("<ErrorMessage>statement not ready 1019</ErrorMessage>", { status: 500 })
          : new Response(statementXml);
      }) as typeof fetch,
    );
    await expect(pending.statement(2)).resolves.toContain("FlexQueryResponse");
    expect(getCalls).toBe(2);
    const missing = new IbkrClient(
      { flexToken: "token", queryId: "42", baseUrl: "https://ibkr.test" },
      (async () => new Response("<FlexQueryResponse></FlexQueryResponse>")) as typeof fetch,
    );
    await expect(missing.statement()).rejects.toMatchObject({ code: "bad_response" });
  });

  it("maps a refused Flex request and missing configuration", async () => {
    const client = new IbkrClient(
      { flexToken: "token", queryId: "42", baseUrl: "https://ibkr.test" },
      (async () =>
        xml(
          "<FlexQueryResponse><ErrorMessage>Invalid token</ErrorMessage></FlexQueryResponse>",
        )) as typeof fetch,
    );
    await expect(client.statement()).rejects.toMatchObject({ code: "unauthorized" });
    expect(() => new IbkrClient({ flexToken: "", queryId: "" })).toThrow(IbkrError);
  });
});
