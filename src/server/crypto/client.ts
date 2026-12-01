import "server-only";

import crypto from "node:crypto";
import { redact } from "@/server/lib/redact";

/**
 * Read-only balances from Coinbase, Binance and Kraken. A key with withdrawal permission is refused
 * before any request is used to sync, and this adapter never exposes trade, deposit or withdraw.
 */
export type CryptoExchange = "coinbase" | "binance" | "kraken";

export interface CryptoConfig {
  exchange: CryptoExchange | string;
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
  baseUrl?: string;
}

export interface CryptoBalance {
  asset: string;
  amount: number;
  /** Value when the exchange reports it; otherwise the caller prices it later. */
  valueIls?: number | null;
}

export class CryptoError extends Error {
  constructor(
    readonly code:
      "unauthorized" | "withdrawal_enabled" | "unsupported" | "unavailable" | "bad_response",
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;
const BASES: Record<CryptoExchange, string> = {
  coinbase: "https://api.coinbase.com",
  binance: "https://api.binance.com",
  kraken: "https://api.kraken.com",
};

const record = (value: unknown): Record<string, unknown> =>
  value != null && typeof value === "object" ? (value as Record<string, unknown>) : {};
const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};
const hmac = (algorithm: string, secret: string | Buffer, value: string): string =>
  crypto.createHmac(algorithm, secret).update(value).digest("hex");

export class CryptoClient {
  readonly exchange: CryptoExchange;
  private readonly base: string;

  constructor(
    private readonly config: CryptoConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    const exchange = config.exchange.trim().toLowerCase();
    if (!["coinbase", "binance", "kraken"].includes(exchange))
      throw new CryptoError("unsupported", `Unknown crypto exchange: ${config.exchange}`);
    if (!config.apiKey.trim() || !config.apiSecret.trim())
      throw new CryptoError("unauthorized", "Crypto API key and secret are required");
    this.exchange = exchange as CryptoExchange;
    this.base = (config.baseUrl?.trim() || BASES[this.exchange]).replace(/\/+$/, "");
  }

  async balances(): Promise<CryptoBalance[]> {
    if (this.exchange === "binance") return this.binanceBalances();
    if (this.exchange === "coinbase") return this.coinbaseBalances();
    return this.krakenBalances();
  }

  private async get(url: string, init?: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        ...init,
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new CryptoError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        true,
      );
    }
    const raw = await response.text();
    if (response.status === 401 || response.status === 403)
      throw new CryptoError("unauthorized", `Exchange rejected the key (HTTP ${response.status})`);
    if (!response.ok)
      throw new CryptoError(
        "unavailable",
        `Exchange request failed (HTTP ${response.status})`,
        response.status >= 500,
      );
    try {
      return JSON.parse(raw);
    } catch {
      throw new CryptoError("bad_response", "Exchange response was not JSON");
    }
  }

  private async binanceBalances(): Promise<CryptoBalance[]> {
    const query = `timestamp=${Date.now()}&recvWindow=5000`;
    const signature = hmac("sha256", this.config.apiSecret, query);
    const payload = record(
      await this.get(`${this.base}/api/v3/account?${query}&signature=${signature}`, {
        headers: { "X-MBX-APIKEY": this.config.apiKey },
      }),
    );
    if (payload.canWithdraw === true)
      throw new CryptoError(
        "withdrawal_enabled",
        "This Binance key can withdraw. Create a read-only key (canWithdraw = false) and connect again.",
      );
    const balances = Array.isArray(payload.balances) ? payload.balances : [];
    return balances
      .map((row) => record(row))
      .map((row) => ({
        asset: String(row.asset ?? ""),
        amount: num(row.free) + num(row.locked),
      }))
      .filter((row) => row.asset && row.amount !== 0);
  }

  private async coinbaseBalances(): Promise<CryptoBalance[]> {
    const path = "/api/v3/brokerage/accounts";
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = hmac("sha256", this.config.apiSecret, `${timestamp}GET${path}`);
    const payload = record(
      await this.get(`${this.base}${path}`, {
        headers: {
          "CB-ACCESS-KEY": this.config.apiKey,
          "CB-ACCESS-SIGN": signature,
          "CB-ACCESS-TIMESTAMP": timestamp,
          "CB-ACCESS-PASSPHRASE": this.config.passphrase ?? "",
        },
      }),
    );
    const accounts = Array.isArray(payload.accounts) ? payload.accounts : [];
    return accounts
      .map((row) => record(row))
      .map((row) => {
        const available = record(row.available_balance);
        return {
          asset: String(available.currency ?? row.currency ?? ""),
          amount: num(available.value),
        };
      })
      .filter((row) => row.asset && row.amount !== 0);
  }

  private async krakenBalances(): Promise<CryptoBalance[]> {
    const path = "/0/private/Balance";
    const nonce = Date.now().toString();
    const body = new URLSearchParams({ nonce }).toString();
    const secret = Buffer.from(this.config.apiSecret, "base64");
    const signature = crypto
      .createHmac("sha512", secret)
      .update(
        path +
          crypto
            .createHash("sha256")
            .update(nonce + body)
            .digest(),
      )
      .digest("base64");
    const payload = record(
      await this.get(`${this.base}${path}`, {
        method: "POST",
        headers: {
          "API-Key": this.config.apiKey,
          "API-Sign": signature,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }),
    );
    if (Array.isArray(payload.error) && payload.error.length > 0)
      throw new CryptoError(
        "unauthorized",
        `Kraken refused the key: ${redact(payload.error.join(", "))}`,
      );
    return Object.entries(record(payload.result))
      .map(([asset, value]) => ({ asset: krakenAsset(asset), amount: num(value) }))
      .filter((row) => row.amount !== 0);
  }
}

const KRAKEN_ALIASES: Record<string, string> = {
  XXBT: "BTC",
  XBT: "BTC",
  XETH: "ETH",
  XXDG: "DOGE",
  XXRP: "XRP",
  XXLM: "XLM",
  XXMR: "XMR",
  ZUSD: "USD",
  ZEUR: "EUR",
  ZGBP: "GBP",
  ZJPY: "JPY",
};

function krakenAsset(asset: string): string {
  return KRAKEN_ALIASES[asset] ?? asset.replace(/^[XZ](?=[A-Z]{3,4}$)/, "");
}
