import "server-only";

import { israelToday } from "@/server/lib/date-utils";
import { utcDay } from "@/lib/dates";
import { linkExternalAccount } from "@/server/lib/external-identity";
import { redact } from "@/server/lib/redact";
import type { ScrapeResult, ScrapedAccount, ScrapedTransaction } from "@/server/scrapers/types";
import {
  FinancyClient,
  FinancyError,
  type FinancyAccount,
  type FinancyTransaction,
} from "./client";

export function mapFinancyTransaction(txn: FinancyTransaction): ScrapedTransaction {
  const original = txn.currency.toUpperCase();
  const chargedCurrency = (
    txn.chargedCurrency ?? (original === "ILS" ? "ILS" : original)
  ).toUpperCase();
  return {
    type: "normal",
    identifier: txn.externalId,
    date: txn.date,
    processedDate: txn.processedDate ?? txn.date,
    originalAmount: txn.amount,
    originalCurrency: original,
    // Financy may report the issuer's ILS conversion. Without one, keep the original amount and let
    // the daily FX layer convert it; never invent a rate here.
    chargedAmount: txn.chargedAmount ?? txn.amount,
    chargedCurrency,
    description: txn.description,
    memo: txn.memo ?? txn.merchant ?? undefined,
    status: txn.status,
    installments:
      txn.installmentNumber != null && txn.installmentTotal != null
        ? { number: txn.installmentNumber, total: txn.installmentTotal }
        : undefined,
  };
}

export function mapFinancyAccounts(accounts: FinancyAccount[]): {
  externalAccountId: string;
  accountNumber: string;
  currency: string;
  balance?: number;
}[] {
  return accounts.map((account) => ({
    externalAccountId: account.externalAccountId,
    accountNumber: account.maskedNumber || account.externalAccountId,
    currency: account.currency,
    balance: account.balance ?? undefined,
  }));
}

/**
 * Read connections → accounts → transactions and shape the answer like a scrape. Accounts are
 * resolved through the external-identity link, so a repeat sync updates the same local account.
 */
export async function connectFinancy(
  workspaceId: number,
  credentials: Record<string, string>,
  startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  const client = new FinancyClient(
    {
      clientId: credentials.clientId ?? "",
      clientSecret: credentials.clientSecret ?? "",
      baseUrl: credentials.baseUrl,
    },
    fetchImpl,
  );
  try {
    const connections = await client.listConnections();
    if (connections.length === 0)
      return {
        success: false,
        accounts: [],
        errorMessage: "No Financy connections. Connect a bank in Financy first.",
      };
    const healthy = connections.filter((connection) => connection.status === "active");
    if (healthy.length === 0)
      return {
        success: false,
        accounts: [],
        errorMessage: "A Financy connection expired or was revoked. Reconnect it in Financy.",
      };

    const accounts = await client.listAccounts();
    if (accounts.length === 0)
      return { success: false, accounts: [], errorMessage: "Financy returned no accounts." };

    const from = utcDay(startDate);
    const to = israelToday();
    const scraped: ScrapedAccount[] = [];
    for (const account of accounts) {
      const linked = linkExternalAccount({
        workspaceId,
        source: "financy",
        externalAccountId: account.externalAccountId,
        connectionId: account.connectionId,
        institution: account.institution,
        currency: account.currency,
        maskedNumber: account.maskedNumber,
        label: account.label,
        kind: account.kind,
      });
      const transactions = await client.listTransactions({
        from,
        to,
        accountId: account.externalAccountId,
        connectionId: account.connectionId,
      });
      scraped.push({
        accountNumber: linked.account.number,
        balance: account.balance ?? undefined,
        transactions: transactions
          .filter((txn) => txn.externalAccountId === account.externalAccountId)
          .map(mapFinancyTransaction),
      });
    }

    const total = scraped.reduce((sum, account) => sum + account.transactions.length, 0);
    console.log(`[financy] success: ${scraped.length} account(s), ${total} transaction(s)`);
    return { success: true, accounts: scraped };
  } catch (error) {
    if (error instanceof FinancyError) {
      console.error("[financy] failed:", error.message);
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    }
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error("[financy] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
