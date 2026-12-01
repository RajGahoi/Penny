import "server-only";

import { redact } from "@/server/lib/redact";

/**
 * Interactive Brokers Flex Web Service. A Flex token and a saved query id are enough; no password.
 * Flex returns XML in two steps (SendRequest → ReferenceCode → GetStatement), and a freshly
 * generated statement can briefly answer "not ready", so the reader retries a small number of times.
 */
export interface IbkrConfig {
  flexToken: string;
  queryId: string;
  baseUrl?: string;
}

interface IbkrTrade {
  symbol: string;
  date: string;
  quantity: number;
  price: number;
  amount: number;
  currency: string;
  side: string;
  description: string;
  assetClass: string;
}

interface IbkrPosition {
  symbol: string;
  quantity: number;
  price: number;
  value: number;
  currency: string;
  assetClass: string;
  description: string;
}

interface IbkrCash {
  date: string;
  amount: number;
  currency: string;
  description: string;
}

export interface IbkrStatement {
  trades: IbkrTrade[];
  positions: IbkrPosition[];
  cash: IbkrCash[];
  nav: number | null;
}

export class IbkrError extends Error {
  constructor(
    readonly code: "unauthorized" | "not_ready" | "bad_response" | "unavailable",
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;
const DEFAULT_BASE = "https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService";

const value = (block: string, name: string): string | null => {
  const match = block.match(new RegExp(`<${name}>\\s*([^<\\r\\n]*)`, "i"));
  return match?.[1]?.trim() || null;
};
const number = (raw: string | null): number => {
  if (raw == null) return 0;
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
/** Flex dates are YYYYMMDD or YYYYMMDD;HHMMSS, sometimes with a separator. */
const flexDate = (raw: string | null): string => {
  if (!raw) return "";
  const compact = raw.match(/^(\d{4})(\d{2})(\d{2})/);
  return compact ? `${compact[1]}-${compact[2]}-${compact[3]}` : raw.slice(0, 10);
};
const blocks = (xml: string, name: string): string[] =>
  [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)<\\/${name}>`, "g"))].map((m) => m[1]);

export function parseFlexStatement(xml: string): IbkrStatement {
  const trades = blocks(xml, "Trade").map((block) => ({
    symbol: value(block, "symbol") ?? "",
    date: flexDate(value(block, "tradeDate")),
    quantity: number(value(block, "quantity")),
    price: number(value(block, "tradePrice")),
    amount: number(value(block, "netCash") ?? value(block, "proceeds")),
    currency: value(block, "currency") ?? "USD",
    side: value(block, "buySell") ?? value(block, "levelOfDetail") ?? "",
    description: value(block, "description") ?? "",
    assetClass: value(block, "assetCategory") ?? "",
  }));

  const positions = blocks(xml, "Position").map((block) => ({
    symbol: value(block, "symbol") ?? "",
    quantity: number(value(block, "position") ?? value(block, "quantity")),
    price: number(value(block, "markPrice") ?? value(block, "closePrice")),
    value: number(value(block, "positionValue") ?? value(block, "value")),
    currency: value(block, "currency") ?? "USD",
    assetClass: value(block, "assetCategory") ?? "",
    description: value(block, "description") ?? "",
  }));

  const cash = blocks(xml, "CashTransaction").map((block) => ({
    date: flexDate(value(block, "dateTime") ?? value(block, "reportDate")),
    amount: number(value(block, "amount")),
    currency: value(block, "currency") ?? "USD",
    description: value(block, "type") ?? value(block, "description") ?? "",
  }));

  const navRaw = xml.match(/<EquitySummaryByReportDateInBase>[\s\S]*?<total>([^<]*)</i);
  return { trades, positions, cash, nav: navRaw ? number(navRaw[1]) : null };
}

export class IbkrClient {
  private readonly base: string;

  constructor(
    private readonly config: IbkrConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    if (!config.flexToken.trim() || !config.queryId.trim())
      throw new IbkrError("unauthorized", "IBKR Flex token and query id are required");
    this.base = (config.baseUrl?.trim() || DEFAULT_BASE).replace(/\/+$/, "");
  }

  private async sendRequest(): Promise<string> {
    const url = `${this.base}/SendRequest?t=${encodeURIComponent(this.config.flexToken)}&q=${encodeURIComponent(this.config.queryId)}&v=3`;
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new IbkrError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        true,
      );
    }
    const xml = await response.text();
    if (!response.ok)
      throw new IbkrError("unavailable", `IBKR SendRequest failed (HTTP ${response.status})`, true);
    const code = value(xml, "ReferenceCode");
    if (code) return code;
    const error = value(xml, "ErrorMessage");
    if (error)
      throw new IbkrError("unauthorized", `IBKR Flex refused the request: ${redact(error)}`);
    throw new IbkrError("bad_response", "IBKR SendRequest returned no ReferenceCode");
  }

  async statement(attempts = 3): Promise<string> {
    const reference = await this.sendRequest();
    for (let attempt = 0; attempt < attempts; attempt++) {
      const url = `${this.base}/GetStatement?t=${encodeURIComponent(this.config.flexToken)}&q=${encodeURIComponent(reference)}&v=3`;
      const response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
      const xml = await response.text();
      if (response.ok && /<FlexQueryResponse/i.test(xml)) return xml;
      const error = value(xml, "ErrorMessage") ?? "";
      if (/not.*ready|try again|1019/i.test(error)) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
        continue;
      }
      throw new IbkrError(
        response.status === 401 ? "unauthorized" : "bad_response",
        `IBKR GetStatement failed${error ? `: ${redact(error)}` : ` (HTTP ${response.status})`}`,
      );
    }
    throw new IbkrError(
      "not_ready",
      "IBKR statement is still being generated; try again later",
      true,
    );
  }

  async fetchStatement(): Promise<IbkrStatement> {
    return parseFlexStatement(await this.statement());
  }
}
