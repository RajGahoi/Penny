import "server-only";

import { redact } from "@/server/lib/redact";

/**
 * PayPal Reporting API, read-only. OAuth client credentials produce a short-lived token; Transaction
 * Search accepts at most 31 days per request, so a longer range is split into windows.
 */
export interface PayPalConfig {
  clientId: string;
  clientSecret: string;
  baseUrl?: string;
}

export interface PayPalTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  fee: number;
  status: "completed" | "pending";
  type: string;
}

export interface PayPalBalance {
  currency: string;
  available: number;
  total: number;
}

export class PayPalError extends Error {
  constructor(
    readonly code: "unauthorized" | "rate_limit" | "unavailable" | "bad_response",
    message: string,
    readonly status?: number,
    readonly retryable = false,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;
const DEFAULT_BASE = "https://api-m.paypal.com";
const MAX_PAGES = 100;

const record = (value: unknown): Record<string, unknown> =>
  value != null && typeof value === "object" ? (value as Record<string, unknown>) : {};
const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};

function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("retry-after");
  const seconds = raw ? Number(raw) : NaN;
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined;
}

function errorFor(response: Response, body: string): PayPalError {
  const detail = redact(body.slice(0, 300)).trim();
  const suffix = detail ? `: ${detail}` : "";
  if (response.status === 401 || response.status === 403)
    return new PayPalError(
      "unauthorized",
      `PayPal rejected the credentials (HTTP ${response.status})${suffix}`,
      response.status,
    );
  if (response.status === 429)
    return new PayPalError(
      "rate_limit",
      `PayPal rate limit reached (HTTP 429)${suffix}`,
      429,
      true,
      retryAfterMs(response),
    );
  if (response.status >= 500)
    return new PayPalError(
      "unavailable",
      `PayPal is unavailable (HTTP ${response.status})${suffix}`,
      response.status,
      true,
    );
  return new PayPalError(
    "bad_response",
    `PayPal request failed (HTTP ${response.status})${suffix}`,
    response.status,
  );
}

export class PayPalClient {
  private readonly base: string;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: PayPalConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    if (!config.clientId.trim() || !config.clientSecret.trim())
      throw new PayPalError("unauthorized", "PayPal client id and secret are required");
    this.base = (config.baseUrl?.trim() || DEFAULT_BASE).replace(/\/+$/, "");
  }

  private async getToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}/v1/oauth2/token`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: "grant_type=client_credentials",
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new PayPalError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        undefined,
        true,
      );
    }
    const raw = await response.text();
    if (!response.ok) throw errorFor(response, raw);
    const payload = record(JSON.parse(raw));
    if (typeof payload.access_token !== "string")
      throw new PayPalError("bad_response", "PayPal token response has no access_token");
    this.token = {
      value: payload.access_token,
      expiresAt: Date.now() + num(payload.expires_in ?? 32_000) * 1000,
    };
    return this.token.value;
  }

  private async get<T>(path: string): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}${path}`, {
        headers: { Authorization: `Bearer ${await this.getToken()}`, Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new PayPalError(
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
      throw new PayPalError("bad_response", "PayPal response was not JSON");
    }
  }

  async balances(): Promise<PayPalBalance[]> {
    const payload = await this.get<unknown>("/v1/reporting/balances?currency_code=ALL");
    const rows = Array.isArray(record(payload).balances)
      ? (record(payload).balances as unknown[])
      : [];
    return rows.map((row) => {
      const item = record(row);
      const available = record(item.available_balance);
      const total = record(item.total_balance);
      return {
        currency: String(available.currency_code ?? total.currency_code ?? "ILS").toUpperCase(),
        available: num(available.value),
        total: num(total.value),
      };
    });
  }

  async transactions(from: string, to: string): Promise<PayPalTransaction[]> {
    const start = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T23:59:59Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
      throw new PayPalError("bad_response", "PayPal transaction range is invalid");

    const out: PayPalTransaction[] = [];
    // Transaction Search documents a 31-day maximum per request.
    for (let cursor = new Date(start); cursor <= end;) {
      const windowEnd = new Date(
        Math.min(cursor.getTime() + 31 * 86_400_000 - 1000, end.getTime()),
      );
      for (let page = 1; page <= MAX_PAGES; page++) {
        const query = new URLSearchParams({
          start_date: cursor.toISOString(),
          end_date: windowEnd.toISOString(),
          fields: "transaction_info",
          page_size: "500",
          page: String(page),
        });
        const payload = await this.get<unknown>(`/v1/reporting/transactions?${query}`);
        const details = record(payload).transaction_details;
        const rows = Array.isArray(details) ? details : [];
        out.push(
          ...rows.map(mapTransaction).filter((row): row is PayPalTransaction => row != null),
        );
        const totalPages = num(record(payload).total_pages ?? 1);
        if (rows.length === 0 || page >= totalPages) break;
      }
      cursor = new Date(windowEnd.getTime() + 1000);
    }
    return out;
  }
}

function mapTransaction(raw: unknown): PayPalTransaction | null {
  const info = record(record(raw).transaction_info);
  const id = info.transaction_id;
  if (typeof id !== "string") return null;
  const amount = record(info.transaction_amount);
  const fee = record(info.fee_amount);
  const status = String(info.transaction_status ?? "").toUpperCase();
  const date = String(info.transaction_initiation_date ?? "").slice(0, 10);
  return {
    id,
    date,
    description: String(info.transaction_subject ?? info.transaction_note ?? "PayPal transaction"),
    amount: num(amount.value),
    currency: String(amount.currency_code ?? "ILS").toUpperCase(),
    fee: num(fee.value),
    status: status === "PENDING" || status === "PARTIALLY_REFUNDED" ? "pending" : "completed",
    type: String(info.transaction_event_code ?? "T0000"),
  };
}
