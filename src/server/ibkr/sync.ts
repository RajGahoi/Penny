import "server-only";

import { utcDay } from "@/lib/dates";
import { linkExternalAccount } from "@/server/lib/external-identity";
import { redact } from "@/server/lib/redact";
import type { ScrapeResult, ScrapedSecurity, ScrapedTransaction } from "@/server/scrapers/types";
import { IbkrClient, IbkrError } from "./client";

/** IBKR Flex: cash movements become transactions; positions become securities. */
export async function connectIbkr(
  workspaceId: number,
  credentials: Record<string, string>,
  startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  const client = new IbkrClient(
    {
      flexToken: credentials.flexToken ?? "",
      queryId: credentials.queryId ?? "",
    },
    fetchImpl,
  );
  try {
    const statement = await client.fetchStatement();
    const linked = linkExternalAccount({
      workspaceId,
      source: "ibkr",
      externalAccountId: credentials.queryId ?? "flex",
      institution: "Interactive Brokers",
      currency: "ILS",
      maskedNumber: "IBKR",
      label: "Interactive Brokers",
      kind: "other",
    });
    const accountNumber = linked.account.number;
    const from = utcDay(startDate);
    const transactions: ScrapedTransaction[] = statement.cash
      .filter((cash) => !cash.date || cash.date >= from)
      .map((cash, index) => ({
        type: "normal",
        identifier: `ibkr-cash-${cash.date}-${index}`,
        date: cash.date,
        processedDate: cash.date,
        originalAmount: cash.amount,
        originalCurrency: cash.currency,
        chargedAmount: cash.amount,
        chargedCurrency: cash.currency,
        description: cash.description || "IBKR cash movement",
        memo: "Interactive Brokers Flex",
        status: "completed",
      }));

    const securities: ScrapedSecurity[] = statement.positions.map((position) => ({
      accountNumber,
      equityNumber: `${position.symbol}-${position.currency}`,
      name: position.description || position.symbol,
      type: "stock",
      currency: position.currency,
      symbol: position.symbol || null,
      quantity: position.quantity,
      value: position.value,
      valueIls: position.currency === "ILS" ? position.value : null,
      costBasis: null,
      details: { assetClass: position.assetClass, price: position.price },
    }));

    return {
      success: true,
      accounts: [{ accountNumber, transactions, balanceOnly: transactions.length === 0 }],
      securities,
      securitiesAccounts: [accountNumber],
    };
  } catch (error) {
    if (error instanceof IbkrError) {
      console.error("[ibkr] failed:", error.message);
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    }
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error("[ibkr] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
