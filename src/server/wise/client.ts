import "server-only";

import { utcDay } from "@/lib/dates";
import { redact } from "@/server/lib/redact";
import type { ScrapedAccount, ScrapedTransaction, ScrapeResult } from "@/server/scrapers/types";

/**
 * Wise (wise.com) through its official API with a read-only personal API token.
 *
 * Wise no longer serves balance statements to personal tokens (PSD2: the request-signing
 * route was withdrawn), so transactions come from the activity feed instead. When Wise
 * refuses the feed too, the connection still reports balances. A downloaded statement
 * file fills the gap (see ./statement-csv.ts).
 *
 * Each currency is an account. Amounts keep their own currency as the original amount and
 * are converted to shekels with Wise's own daily rate as the charged amount, the way a card
 * stores a foreign purchase.
 */

const WISE_API = "https://api.wise.com";

/** Safety stop for the activity feed's pagination. */
const MAX_ACTIVITY_PAGES = 100;

type FetchFn = typeof fetch;

interface WiseMoney {
  value?: number;
  currency?: string;
}

interface WiseProfile {
  id: number;
  type?: string;
}

interface WiseBalance {
  id: number;
  currency: string;
  type?: string;
  amount?: WiseMoney;
}

export interface WiseActivity {
  id?: string;
  type?: string;
  resource?: { type?: string; id?: string | number } | null;
  title?: string;
  description?: string;
  primaryAmount?: string;
  status?: string;
  createdOn?: string;
}

interface WiseRate {
  rate: number;
  time: string;
}

/** A day-keyed (YYYY-MM-DD) series of currency→ILS rates, sorted by day. */
export type RateSeries = { day: string; rate: number }[];
/** Rates per currency; ILS needs none. */
export type RateBook = Map<string, RateSeries>;

/** A Wise movement in its own currency, from the activity feed or a statement file. */
export interface WiseRow {
  /** ISO timestamp or YYYY-MM-DD. */
  date: string;
  /** Signed: money out is negative. */
  amount: number;
  currency: string;
  description: string;
  memo?: string;
  identifier?: string;
  status: "completed" | "pending";
}

class WiseHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The rate on `day`, else the latest one before it, else the earliest known. */
export function rateOn(series: RateSeries, day: string): number | null {
  if (series.length === 0) return null;
  let found: number | null = null;
  for (const point of series) {
    if (point.day > day) break;
    found = point.rate;
  }
  return found ?? series[0].rate;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const stripTags = (s: string | undefined) => {
  let text = "";
  let inTag = false;
  for (const ch of s ?? "") {
    if (ch === "<") inTag = true;
    else if (ch === ">") inTag = false;
    else if (!inTag) text += ch;
  }
  return text
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Reads an activity amount: "12.50 EUR", "1,234 USD", "<positive>+ 100 EUR</positive>".
 * Wise marks money in with <positive> or a plus; everything else is money out. Wise documents
 * the tag on the title, but live amounts can carry it too, so check both.
 */
export function parseActivityAmount(
  raw: string | undefined,
  title = "",
): { amount: number; currency: string } | null {
  if (!raw) return null;
  const incoming = /<positive>/i.test(raw) || /<positive>/i.test(title);
  const text = stripTags(raw);
  const m = text.match(/([+\-−])?\s*(\d[\d,]*(?:\.\d+)?)\s*([A-Z]{3})\b/);
  if (!m) return null;
  const value = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(value) || value === 0) return null;
  const sign = m[1] === "+" || incoming ? 1 : -1;
  return { amount: sign * value, currency: m[3] };
}

// Moves between your own Wise balances and card checks: not spending or income.
const SKIPPED_ACTIVITY_TYPES = new Set(["CARD_CHECK", "CONVERSION", "INTERBALANCE"]);

/** Activity → row, or null for ones that are not money movements (cancelled, checks, own conversions). */
export function activityToRow(a: WiseActivity): WiseRow | null {
  const status = (a.status ?? "").toUpperCase();
  const mapped =
    status === "COMPLETED"
      ? "completed"
      : status === "IN_PROGRESS" || status === "PENDING"
        ? "pending"
        : null;
  if (!mapped || !a.createdOn || SKIPPED_ACTIVITY_TYPES.has((a.type ?? "").toUpperCase()))
    return null;
  const money = parseActivityAmount(a.primaryAmount, a.title);
  if (!money) return null;
  const description =
    stripTags(a.title) || stripTags(a.description) || a.type || "Wise transaction";
  const detail = stripTags(a.description);
  return {
    date: a.createdOn,
    amount: money.amount,
    currency: money.currency,
    description,
    memo: detail && detail !== description ? detail : undefined,
    // Matches the "TransferWise ID" a statement file uses (e.g. CARD_TRANSACTION-123).
    identifier:
      a.resource?.type && a.resource.id != null ? `${a.resource.type}-${a.resource.id}` : a.id,
    status: mapped,
  };
}

/** Converts rows to ILS and groups them into one account per currency. */
export function rowsToAccounts(
  rows: WiseRow[],
  rates: RateBook,
  accountFor: (currency: string) => string = (c) => c,
): Map<string, ScrapedTransaction[]> {
  const out = new Map<string, ScrapedTransaction[]>();
  for (const row of rows) {
    const currency = row.currency.toUpperCase();
    const day = row.date.slice(0, 10);
    const rate = currency === "ILS" ? 1 : rateOn(rates.get(currency) ?? [], day);
    if (rate == null) throw new Error(`No ${currency}→ILS rate from Wise for ${day}.`);
    const account = accountFor(currency);
    const list = out.get(account) ?? [];
    list.push({
      type: "normal",
      identifier: row.identifier,
      date: row.date,
      processedDate: row.date,
      originalAmount: row.amount,
      originalCurrency: currency,
      chargedAmount: round2(row.amount * rate),
      chargedCurrency: "ILS",
      description: row.description,
      memo: row.memo,
      status: row.status,
    });
    out.set(account, list);
  }
  return out;
}

function messageFor(status: number, body: string): string {
  const detail = redact(body.slice(0, 300)).trim();
  if (status === 401)
    return "Wise rejected the API token (HTTP 401). Create a new read-only token in Wise.";
  if (status === 403) return `Wise refused the request (HTTP 403).${detail ? ` ${detail}` : ""}`;
  if (status === 429) return "Wise rate limit reached (HTTP 429). Try again in a few minutes.";
  return `Wise request failed (HTTP ${status}).${detail ? ` ${detail}` : ""}`;
}

export class WiseClient {
  private readonly token: string;

  constructor(
    token: string | undefined,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    const t = token?.trim();
    if (!t) throw new Error("Wise API token is missing.");
    this.token = t;
  }

  async get<T>(path: string): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${WISE_API}${path}`, {
        headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Wise is unreachable: ${redact(msg)}`);
    }
    const text = await response.text();
    if (!response.ok) throw new WiseHttpError(response.status, messageFor(response.status, text));
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error("Wise returned a response that is not JSON.");
    }
  }
}

function toRateSeries(rates: WiseRate[]): RateSeries {
  return rates
    .filter((r) => Number.isFinite(r.rate) && r.rate > 0 && r.time)
    .map((r) => ({ day: r.time.slice(0, 10), rate: r.rate }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Daily currency→ILS rates from Wise over [from, to], with today's rate as the last point. */
export async function loadRates(
  client: WiseClient,
  currencies: Iterable<string>,
  from: Date,
  to: Date,
): Promise<RateBook> {
  const book: RateBook = new Map();
  const q = encodeURIComponent;
  for (const raw of currencies) {
    const currency = raw.toUpperCase();
    if (currency === "ILS" || book.has(currency)) continue;
    const history = toRateSeries(
      await client.get<WiseRate[]>(
        `/v1/rates?source=${q(currency)}&target=ILS&from=${q(from.toISOString())}&to=${q(to.toISOString())}&group=day`,
      ),
    );
    const latest = toRateSeries(
      await client.get<WiseRate[]>(`/v1/rates?source=${q(currency)}&target=ILS`),
    );
    book.set(currency, [...history, ...latest.map((p) => ({ ...p, day: utcDay(to) }))]);
  }
  return book;
}

const isPersonal = (p: WiseProfile) => (p.type ?? "").toUpperCase() === "PERSONAL";

/** The personal profile's accounts are named by currency ("EUR"); a business one carries its id. */
export const accountNamer = (profile: WiseProfile) => (currency: string) =>
  isPersonal(profile) ? currency : `${currency}-${profile.id}`;

/**
 * The profile a statement file belongs to. A Wise export does not say, so it is the only
 * profile, else the personal one (a business statement then needs its own token).
 */
export async function statementProfile(client: WiseClient): Promise<WiseProfile> {
  const profiles = await client.get<WiseProfile[]>("/v2/profiles");
  if (!Array.isArray(profiles) || profiles.length === 0) {
    throw new Error("Wise returned no profiles for this token.");
  }
  return profiles.length === 1 ? profiles[0] : (profiles.find(isPersonal) ?? profiles[0]);
}

/** Every activity since `since`, oldest pages last. Throws WiseHttpError when Wise refuses the feed. */
async function loadActivities(
  client: WiseClient,
  profileId: number,
  since: Date,
  until: Date,
): Promise<WiseActivity[]> {
  const all: WiseActivity[] = [];
  let cursor: string | undefined;
  let more = true;
  for (let page = 0; more && page < MAX_ACTIVITY_PAGES; page++) {
    const qs = new URLSearchParams({
      since: since.toISOString(),
      until: until.toISOString(),
      size: "100",
    });
    if (cursor) qs.set("nextCursor", cursor);
    const res = await client.get<{ cursor?: string | null; activities?: WiseActivity[] }>(
      `/v1/profiles/${profileId}/activities?${qs}`,
    );
    const batch = res.activities ?? [];
    all.push(...batch);
    more = Boolean(res.cursor) && batch.length > 0;
    cursor = res.cursor ?? undefined;
  }
  // Saving part of the history as complete would prune pending rows on the pages not read.
  if (more) {
    throw new Error(
      `Wise activity has more than ${MAX_ACTIVITY_PAGES} pages; sync a shorter period or import a statement file.`,
    );
  }
  return all;
}

/**
 * Reads every balance of every profile the token can see, and the activity since
 * `startDate`. Shaped as a scrape result so the sync pipeline stays identical.
 */
export async function connectWise(
  credentials: Record<string, string>,
  startDate: Date,
  options: { fetchImpl?: FetchFn; now?: Date } = {},
): Promise<ScrapeResult> {
  try {
    const client = new WiseClient(credentials.apiToken, options.fetchImpl ?? fetch);
    const end = options.now ?? new Date();

    const profiles = await client.get<WiseProfile[]>("/v2/profiles");
    if (!Array.isArray(profiles) || profiles.length === 0) {
      return {
        success: false,
        accounts: [],
        errorMessage: "Wise returned no profiles for this token.",
      };
    }

    const accounts: ScrapedAccount[] = [];
    let feedRefused = false;

    for (const profile of profiles) {
      const nameOf = accountNamer(profile);
      const balances = (
        await client.get<WiseBalance[]>(`/v4/profiles/${profile.id}/balances?types=STANDARD`)
      ).filter((b) => (b.type ?? "STANDARD").toUpperCase() === "STANDARD");

      let rows: WiseRow[] = [];
      try {
        rows = (await loadActivities(client, profile.id, startDate, end))
          .map(activityToRow)
          .filter((r): r is WiseRow => r !== null);
      } catch (err) {
        if (!(err instanceof WiseHttpError) || (err.status !== 403 && err.status !== 401))
          throw err;
        feedRefused = true;
        console.warn(`[wise] activity feed refused (HTTP ${err.status}); syncing balances only.`);
      }

      const currencies = new Set([
        ...balances.map((b) => b.currency),
        ...rows.map((r) => r.currency),
      ]);
      const rates = await loadRates(client, currencies, startDate, end);
      const byAccount = rowsToAccounts(rows, rates, nameOf);

      for (const balance of balances) {
        const currency = balance.currency.toUpperCase();
        const accountNumber = nameOf(currency);
        const transactions = byAccount.get(accountNumber) ?? [];
        byAccount.delete(accountNumber);
        // Every open balance is reported, zero included, so an emptied one clears its stored balance.
        const value = balance.amount?.value ?? 0;
        const rate = currency === "ILS" ? 1 : rateOn(rates.get(currency) ?? [], utcDay(end));
        accounts.push({
          accountNumber,
          balance: rate != null && Number.isFinite(value) ? round2(value * rate) : undefined,
          balanceOnly: feedRefused || undefined,
          // The shekel value moves with the rate, and own-balance conversions are left out, so a
          // gap between balance and transactions is not a missing row.
          skipDriftCheck: true,
          transactions,
        });
      }
      // Activity in a currency whose balance has since been closed.
      for (const [accountNumber, transactions] of byAccount)
        accounts.push({ accountNumber, transactions });
    }

    const total = accounts.reduce((sum, a) => sum + a.transactions.length, 0);
    console.log(
      `[wise] success: ${accounts.length} balance(s), ${total} transaction(s)${feedRefused ? " (balances only: import a statement file for transactions)" : ""}`,
    );
    return { success: true, accounts };
  } catch (err) {
    const message = redact(err instanceof Error ? err.message : String(err));
    console.error("[wise] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
