import "server-only";

import { israelToday } from "@/server/lib/date-utils";
import { utcDay } from "@/lib/dates";
import { linkExternalAccount } from "@/server/lib/external-identity";
import { redact } from "@/server/lib/redact";
import type { ScrapeResult, ScrapedAccount } from "@/server/scrapers/types";
import { PayPalClient, PayPalError, type PayPalTransaction } from "./client";

function mapPayPalTransaction(txn: PayPalTransaction): {
  type: "normal";
  identifier: string;
  date: string;
  processedDate: string;
  originalAmount: number;
  originalCurrency: string;
  chargedAmount: number;
  chargedCurrency: string;
  description: string;
  memo: string;
  status: "completed" | "pending";
} {
  return {
    type: "normal",
    identifier: txn.id,
    date: txn.date,
    processedDate: txn.date,
    originalAmount: txn.amount,
    originalCurrency: txn.currency,
    chargedAmount: txn.amount,
    chargedCurrency: txn.currency,
    description: txn.description,
    memo: txn.fee ? `PayPal fee ${txn.fee} ${txn.currency}` : txn.type,
    status: txn.status,
  };
}

export async function connectPayPal(
  workspaceId: number,
  credentials: Record<string, string>,
  startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  const client = new PayPalClient(
    { clientId: credentials.clientId ?? "", clientSecret: credentials.clientSecret ?? "" },
    fetchImpl,
  );
  try {
    const balances = await client.balances();
    const transactions = await client.transactions(utcDay(startDate), israelToday());
    if (balances.length === 0 && transactions.length === 0)
      return {
        success: false,
        accounts: [],
        errorMessage: "PayPal returned no balances or transactions.",
      };

    const accounts = new Map<string, ScrapedAccount>();
    for (const balance of balances) {
      const linked = linkExternalAccount({
        workspaceId,
        source: "paypal",
        externalAccountId: `paypal-${balance.currency}`,
        institution: "PayPal",
        currency: balance.currency,
        maskedNumber: `paypal-${balance.currency}`,
        label: `PayPal ${balance.currency}`,
        kind: "bank",
      });
      accounts.set(balance.currency, {
        accountNumber: linked.account.number,
        balance: balance.available,
        transactions: [],
      });
    }
    for (const txn of transactions) {
      let account = accounts.get(txn.currency);
      if (!account) {
        const linked = linkExternalAccount({
          workspaceId,
          source: "paypal",
          externalAccountId: `paypal-${txn.currency}`,
          institution: "PayPal",
          currency: txn.currency,
          maskedNumber: `paypal-${txn.currency}`,
          label: `PayPal ${txn.currency}`,
          kind: "bank",
        });
        account = { accountNumber: linked.account.number, transactions: [] };
        accounts.set(txn.currency, account);
      }
      account.transactions.push(mapPayPalTransaction(txn));
    }
    return { success: true, accounts: [...accounts.values()] };
  } catch (error) {
    if (error instanceof PayPalError) {
      console.error("[paypal] failed:", error.message);
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    }
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error("[paypal] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
