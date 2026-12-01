import "server-only";

import { redact } from "@/server/lib/redact";

/**
 * Financy / Open-Finance.ai read-only client. Authentication is OAuth client credentials, issued to
 * the household's own Financy account; connections themselves are created in Financy's UI. This file
 * speaks only the documented read endpoints, so a plan or consent change becomes a clear message
 * instead of a broken sync.
 */
export interface FinancyConfig {
  clientId: string;
  clientSecret: string;
  baseUrl?: string;
}

export interface FinancyConnection {
  id: string;
  institution?: string | null;
  status: "active" | "expired" | "revoked" | "error";
  expiresAt?: string | null;
  lastFetchedAt?: string | null;
}

export interface FinancyAccount {
  externalAccountId: string;
  connectionId: string;
  institution?: string | null;
  label: string;
  currency: string;
  kind: "bank" | "card" | "other";
  maskedNumber?: string | null;
  balance?: number | null;
}

export interface FinancyTransaction {
  externalId: string;
  externalAccountId: string;
  connectionId: string;
  date: string;
  processedDate?: string | null;
  description: string;
  memo?: string | null;
  amount: number;
  currency: string;
  chargedAmount?: number | null;
  chargedCurrency?: string | null;
  markupFee?: number | null;
  category?: string | null;
  changedCategory?: string | null;
  merchant?: string | null;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
  status: "completed" | "pending";
}

export type FinancyErrorCode =
  | "unauthorized"
  | "plan"
  | "payment"
  | "connection"
  | "locked"
  | "rate_limit"
  | "unavailable"
  | "bad_response";

export class FinancyError extends Error {
  constructor(
    readonly code: FinancyErrorCode,
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;
const DEFAULT_BASE = "https://api-financy.open-finance.ai";
const MAX_PAGES = 50;

function errorFor(status: number, body: string): FinancyError {
  const detail = redact(body.slice(0, 300)).trim();
  const suffix = detail ? `: ${detail}` : "";
  if (status === 401)
    return new FinancyError(
      "unauthorized",
      `Financy rejected the credentials (HTTP 401)${suffix}`,
      status,
    );
  if (status === 403 && /NOT_AVAILABLE_ON_PLAN/i.test(body))
    return new FinancyError(
      "plan",
      `Financy plan does not include this endpoint (HTTP 403)${suffix}`,
      status,
    );
  if (status === 403)
    return new FinancyError(
      "unauthorized",
      `Financy refused the request (HTTP 403)${suffix}`,
      status,
    );
  if (status === 402)
    return new FinancyError(
      "payment",
      `Financy account needs attention (HTTP 402)${suffix}`,
      status,
    );
  if (status === 409)
    return new FinancyError(
      "connection",
      `Financy connection needs to be re-approved (HTTP 409)${suffix}`,
      status,
    );
  if (status === 423)
    return new FinancyError("locked", `Financy account is locked (HTTP 423)${suffix}`, status);
  if (status === 429)
    return new FinancyError(
      "rate_limit",
      `Financy rate limit reached (HTTP 429)${suffix}`,
      status,
      true,
    );
  if (status >= 500)
    return new FinancyError(
      "unavailable",
      `Financy is unavailable (HTTP ${status})${suffix}`,
      status,
      true,
    );
  return new FinancyError(
    "bad_response",
    `Financy request failed (HTTP ${status})${suffix}`,
    status,
  );
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value != null && typeof value === "object" ? (value as Record<string, unknown>) : {};

const asArray = <T>(value: unknown, key: string): T[] => {
  const record = asRecord(value);
  const list = record[key] ?? record.data ?? value;
  return Array.isArray(list) ? (list as T[]) : [];
};

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const number = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
};

export class FinancyClient {
  private readonly base: string;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: FinancyConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    if (!config.clientId.trim() || !config.clientSecret.trim())
      throw new FinancyError("unauthorized", "Financy client id and secret are required");
    this.base = (config.baseUrl?.trim() || DEFAULT_BASE).replace(/\/+$/, "");
  }

  private async getToken(force = false): Promise<string> {
    if (!force && this.token && this.token.expiresAt > Date.now() + 30_000) return this.token.value;
    const body = new URLSearchParams({ grant_type: "client_credentials" });
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}/oauth/token`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new FinancyError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        undefined,
        true,
      );
    }
    const raw = await response.text();
    if (!response.ok) throw errorFor(response.status, raw);
    let payload: Record<string, unknown>;
    try {
      payload = asRecord(JSON.parse(raw));
    } catch {
      throw new FinancyError("bad_response", "Financy token response was not JSON");
    }
    const value = text(payload.access_token);
    if (!value)
      throw new FinancyError("bad_response", "Financy token response has no access_token");
    const expiresIn = number(payload.expires_in) ?? 300;
    this.token = { value, expiresAt: Date.now() + expiresIn * 1000 };
    return value;
  }

  private async getJson<T>(path: string, retry = true): Promise<T> {
    const token = await this.getToken();
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}${path}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new FinancyError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        undefined,
        true,
      );
    }
    const raw = await response.text();
    if (response.status === 401 && retry) {
      this.token = null;
      return this.getJson<T>(path, false);
    }
    if (!response.ok) throw errorFor(response.status, raw);
    if (!raw.trim()) return {} as T;
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new FinancyError("bad_response", "Financy response was not JSON");
    }
  }

  async listConnections(): Promise<FinancyConnection[]> {
    const payload = await this.getJson<unknown>("/v2/connections");
    return asArray<Record<string, unknown>>(payload, "connections")
      .map((row): FinancyConnection => {
        const status = String(row.status ?? "").toLowerCase();
        return {
          id: String(row.id ?? row.connectionId ?? ""),
          institution: text(row.institutionName ?? row.institution ?? row.provider),
          status:
            status === "expired"
              ? "expired"
              : status === "revoked"
                ? "revoked"
                : status === "error" || status === "failed"
                  ? "error"
                  : "active",
          expiresAt: text(row.expiresAt ?? row.expirationDate),
          lastFetchedAt: text(row.lastFetchedAt ?? row.lastSyncAt),
        };
      })
      .filter((row) => row.id);
  }

  async listAccounts(connectionId?: string | null): Promise<FinancyAccount[]> {
    const query = new URLSearchParams({ limit: "500" });
    if (connectionId) query.set("connectionId", connectionId);
    const payload = await this.getJson<unknown>(`/v2/data/accounts?${query}`);
    return asArray<Record<string, unknown>>(payload, "accounts")
      .map((row) => {
        const type = String(row.type ?? row.accountType ?? "").toLowerCase();
        return {
          externalAccountId: String(row.id ?? row.accountId ?? row.SK ?? ""),
          connectionId: String(row.connectionId ?? connectionId ?? ""),
          institution: text(row.institutionName ?? row.institution ?? row.provider),
          label: text(row.name ?? row.label ?? row.displayName) ?? "Financy account",
          currency: (text(row.currency) ?? "ILS").toUpperCase(),
          kind: type.includes("card")
            ? ("card" as const)
            : type.includes("bank")
              ? ("bank" as const)
              : ("other" as const),
          maskedNumber: text(row.maskedNumber ?? row.last4 ?? row.accountNumber),
          balance: number(asRecord(row.balance).amount ?? row.balance),
        };
      })
      .filter((row) => row.externalAccountId);
  }

  async listTransactions(query: {
    from: string;
    to: string;
    accountId?: string | null;
    connectionId?: string | null;
  }): Promise<FinancyTransaction[]> {
    const params = new URLSearchParams({
      dateFrom: query.from,
      dateTo: query.to,
      includeDuplicates: "0",
    });
    if (query.accountId) params.set("accountId", query.accountId);
    if (query.connectionId) params.set("connectionId", query.connectionId);
    let next: string | null = null;
    const out: FinancyTransaction[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const payload = await this.getJson<unknown>(
        `/v2/data/transactions?${next ? `nextPage=${encodeURIComponent(next)}` : params}`,
      );
      const rows = asArray<Record<string, unknown>>(payload, "transactions");
      out.push(...rows.map(mapTransaction).filter((row): row is FinancyTransaction => row != null));
      const pageInfo = asRecord(asRecord(payload).pagination ?? asRecord(payload).page);
      next = text(pageInfo.nextPage ?? asRecord(payload).nextPage);
      if (!next || rows.length === 0) return out;
    }
    throw new FinancyError(
      "bad_response",
      `Financy returned more than ${MAX_PAGES} transaction pages`,
    );
  }
}

function mapTransaction(row: Record<string, unknown>): FinancyTransaction | null {
  const externalId = text(row.id ?? row.transactionId ?? row.SK);
  const externalAccountId = text(row.accountId ?? asRecord(row.account).id);
  const date = text(row.date ?? row.bookingDate ?? row.valueDate);
  if (!externalId || !externalAccountId || !date) return null;
  const original = asRecord(row.originalAmount);
  const charged = asRecord(row.chargedAmount);
  const amount = number(original.amount ?? row.amount) ?? 0;
  const currency = (text(original.currency ?? row.currency) ?? "ILS").toUpperCase();
  const status = String(row.status ?? "").toLowerCase();
  const installments = asRecord(row.installments);
  return {
    externalId,
    externalAccountId,
    connectionId: String(row.connectionId ?? ""),
    date,
    processedDate: text(row.processedDate),
    description: text(row.description ?? row.merchantName ?? row.merchant) ?? "Financy transaction",
    memo: text(row.memo ?? row.notes),
    amount,
    currency,
    chargedAmount: number(charged.amount) ?? (currency === "ILS" ? amount : null),
    chargedCurrency: text(charged.currency)?.toUpperCase() ?? (currency === "ILS" ? "ILS" : null),
    markupFee: number(row.markupFee),
    category: text(row.category ?? asRecord(row.category).name),
    changedCategory: text(row.changedCategory),
    merchant: text(row.merchantName ?? row.merchant),
    installmentNumber: number(installments.number),
    installmentTotal: number(installments.total),
    status: status === "pending" || status === "in_progress" ? "pending" : "completed",
  };
}
