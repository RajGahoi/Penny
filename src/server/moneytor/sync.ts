import "server-only";

import { israelToday } from "@/server/lib/date-utils";
import { utcDay } from "@/lib/dates";
import { linkExternalAccount } from "@/server/lib/external-identity";
import { redact } from "@/server/lib/redact";
import type { ScrapeResult, ScrapedAccount, ScrapedTransaction } from "@/server/scrapers/types";
import {
  MoneytorClient,
  MoneytorError,
  type MoneytorAsset,
  type MoneytorTransaction,
} from "./client";

function mapMoneytorTransaction(txn: MoneytorTransaction): ScrapedTransaction {
  const currency = txn.currency.toUpperCase();
  return {
    type: "normal",
    identifier: txn.id,
    date: txn.date,
    processedDate: txn.date,
    originalAmount: txn.amount,
    originalCurrency: currency,
    chargedAmount: txn.chargedAmount ?? txn.amount,
    chargedCurrency: txn.chargedCurrency ?? (currency === "ILS" ? "ILS" : currency),
    description: txn.description,
    memo: txn.memo ?? undefined,
    status: txn.status,
  };
}

function accountKind(asset: MoneytorAsset): "bank" | "card" | "other" {
  if (/bank|checking|savings|current/.test(asset.kind)) return "bank";
  if (/card|credit/.test(asset.kind)) return "card";
  return "other";
}

export async function connectMoneytor(
  workspaceId: number,
  credentials: Record<string, string>,
  startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  const client = new MoneytorClient(
    { token: credentials.apiToken ?? "", baseUrl: credentials.baseUrl },
    fetchImpl,
  );
  try {
    const assets = await client.assets();
    if (assets.length === 0)
      return { success: false, accounts: [], errorMessage: "Moneytor returned no assets." };

    const accounts = new Map<
      string,
      { number: string; balance?: number; transactions: ScrapedTransaction[] }
    >();
    for (const asset of assets) {
      const linked = linkExternalAccount({
        workspaceId,
        source: "moneytor",
        externalAccountId: asset.id,
        connectionId: asset.connectionId,
        institution: "Moneytor",
        currency: asset.currency,
        label: asset.name,
        kind: accountKind(asset),
      });
      accounts.set(asset.id, {
        number: linked.account.number,
        balance: asset.value,
        transactions: [],
      });
    }

    const { transactions, truncated } = await client.allTransactions({
      from: utcDay(startDate),
      to: israelToday(),
    });
    for (const txn of transactions) {
      const account = accounts.get(txn.assetId);
      if (account) account.transactions.push(mapMoneytorTransaction(txn));
    }

    const scraped: ScrapedAccount[] = [...accounts.values()].map((account) => ({
      accountNumber: account.number,
      balance: account.balance,
      transactions: account.transactions,
    }));
    const total = scraped.reduce((sum, account) => sum + account.transactions.length, 0);
    console.log(`[moneytor] success: ${scraped.length} asset(s), ${total} transaction(s)`);
    return {
      success: true,
      accounts: scraped,
      ...(truncated
        ? {
            errorMessage:
              "Moneytor history was truncated at the page limit; run the sync again later.",
          }
        : {}),
    };
  } catch (error) {
    if (error instanceof MoneytorError) {
      console.error("[moneytor] failed:", error.message);
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    }
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error("[moneytor] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
