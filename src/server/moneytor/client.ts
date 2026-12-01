import "server-only";

import { redact } from "@/server/lib/redact";

/**
 * Moneytor's public read API (Premium). A personal token is valid for about six months; every
 * workspace connects with its own token. The API is small and rate-limited (30/hour, 300/day), so
 * this client pages with a hard stop and never retries aggressively.
 */
export interface MoneytorConfig {
  token: string;
  baseUrl?: string;
}

export interface MoneytorAsset {
  id: string;
  kind: string;
  name: string;
  currency: string;
  value: number;
  openfinanceAssetId?: string | null;
  connectionId?: string | null;
}

export interface MoneytorTransaction {
  id: string;
  assetId: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  chargedAmount?: number | null;
  chargedCurrency?: string | null;
  status: "completed" | "pending";
  memo?: string | null;
}

export type MoneytorErrorCode =
  "token_expired" | "premium" | "rate_limit" | "unavailable" | "bad_response";

export class MoneytorError extends Error {
  constructor(
    readonly code: MoneytorErrorCode,
    message: string,
    readonly status?: number,
    readonly retryable = false,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;
const DEFAULT_BASE = "https://app.moneytor.co.il";
const MAX_PAGES = 100;

function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("retry-after") ?? response.headers.get("x-ratelimit-reset");
  if (!raw) return undefined;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined;
}

function errorFor(response: Response, body: string): MoneytorError {
  const detail = redact(body.slice(0, 300)).trim();
  const suffix = detail ? `: ${detail}` : "";
  const status = response.status;
  if (status === 401)
    return new MoneytorError(
      "token_expired",
      `Moneytor API token expired or invalid (HTTP 401)${suffix}`,
      status,
    );
  if (status === 403)
    return new MoneytorError(
      "premium",
      `Moneytor Premium is required for this endpoint (HTTP 403)${suffix}`,
      status,
    );
  if (status === 429)
    return new MoneytorError(
      "rate_limit",
      `Moneytor rate limit reached (HTTP 429)${suffix}`,
      status,
      true,
      retryAfterMs(response),
    );
  if (status >= 500)
    return new MoneytorError(
      "unavailable",
      `Moneytor is unavailable (HTTP ${status})${suffix}`,
      status,
      true,
    );
  return new MoneytorError(
    "bad_response",
    `Moneytor request failed (HTTP ${status})${suffix}`,
    status,
  );
}

const record = (value: unknown): Record<string, unknown> =>
  value != null && typeof value === "object" ? (value as Record<string, unknown>) : {};
const listOf = (payload: unknown, key: string): Record<string, unknown>[] => {
  const value = record(payload)[key] ?? record(payload).data ?? payload;
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
};
const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
};

export class MoneytorClient {
  private readonly base: string;

  constructor(
    private readonly config: MoneytorConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    if (!config.token.trim())
      throw new MoneytorError("token_expired", "Moneytor API token is missing");
    this.base = (config.baseUrl?.trim() || DEFAULT_BASE).replace(/\/+$/, "");
  }

  private async get<T>(path: string, query?: Record<string, string | number>): Promise<T> {
    const url = new URL(`${this.base}${path}`);
    for (const [key, value] of Object.entries(query ?? {}))
      url.searchParams.set(key, String(value));
    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        headers: { Authorization: `Bearer ${this.config.token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new MoneytorError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        undefined,
        true,
      );
    }
    const raw = await response.text();
    if (!response.ok) throw errorFor(response, raw);
    if (!raw.trim()) return {} as T;
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new MoneytorError("bad_response", "Moneytor response was not JSON");
    }
  }

  async assetWorth(): Promise<Record<string, unknown>> {
    return this.get<Record<string, unknown>>("/api/v1/assetWorth");
  }

  async assets(): Promise<MoneytorAsset[]> {
    const payload = await this.get<unknown>("/api/v1/assets");
    return listOf(payload, "assets")
      .map((row) => ({
        id: String(row.id ?? row.assetId ?? row.openfinance_asset_id ?? ""),
        kind: String(row.kind ?? row.type ?? "other").toLowerCase(),
        name: text(row.name ?? row.label) ?? "Moneytor asset",
        currency: (text(row.currency) ?? "ILS").toUpperCase(),
        value: num(row.value ?? row.amount ?? row.balance) ?? 0,
        openfinanceAssetId: text(row.openfinance_asset_id ?? row.openfinanceAssetId),
        connectionId: text(row.openfinance_connection_id ?? row.connectionId),
      }))
      .filter((row) => row.id);
  }

  async transactions(query: {
    from: string;
    to: string;
    limit?: number;
    offset?: number;
  }): Promise<MoneytorTransaction[]> {
    const payload = await this.get<unknown>("/api/v1/transactions", {
      from: query.from,
      to: query.to,
      limit: query.limit ?? 500,
      offset: query.offset ?? 0,
    });
    return listOf(payload, "transactions")
      .map((row) => {
        const status = String(row.status ?? "").toLowerCase();
        return {
          id: String(row.id ?? row.transactionId ?? ""),
          assetId: String(row.assetId ?? row.asset_id ?? row.openfinance_asset_id ?? ""),
          date: text(row.date ?? row.bookingDate) ?? query.from,
          description: text(row.description ?? row.merchant ?? row.name) ?? "Moneytor transaction",
          amount: num(row.amount ?? record(row.originalAmount).amount) ?? 0,
          currency: (
            text(row.currency ?? record(row.originalAmount).currency) ?? "ILS"
          ).toUpperCase(),
          chargedAmount: num(record(row.chargedAmount).amount ?? row.chargedAmount),
          chargedCurrency: text(record(row.chargedAmount).currency)?.toUpperCase() ?? null,
          status:
            status === "pending" || status === "in_progress"
              ? ("pending" as const)
              : ("completed" as const),
          memo: text(row.memo ?? row.notes),
        };
      })
      .filter((row) => row.id && row.assetId);
  }

  /** All pages up to the hard stop; returns the rows and whether more remain. */
  async allTransactions(query: { from: string; to: string; pageSize?: number }): Promise<{
    transactions: MoneytorTransaction[];
    truncated: boolean;
  }> {
    const pageSize = query.pageSize ?? 500;
    const out: MoneytorTransaction[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const rows = await this.transactions({
        from: query.from,
        to: query.to,
        limit: pageSize,
        offset: page * pageSize,
      });
      out.push(...rows);
      if (rows.length < pageSize) return { transactions: out, truncated: false };
    }
    return { transactions: out, truncated: true };
  }

  async insurance(): Promise<Record<string, unknown>[]> {
    const payload = await this.get<unknown>("/api/v1/insurance");
    return listOf(payload, "insurance");
  }
}
