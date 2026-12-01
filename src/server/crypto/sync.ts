import "server-only";

import { linkExternalAccount } from "@/server/lib/external-identity";
import { redact } from "@/server/lib/redact";
import type { ScrapeResult, ScrapedSecurity } from "@/server/scrapers/types";
import { CryptoClient, CryptoError } from "./client";

/** Crypto read-only: balances become holdings. Trades are intentionally not fetched in 1.0. */
export async function connectCrypto(
  workspaceId: number,
  credentials: Record<string, string>,
  _startDate: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<ScrapeResult> {
  const client = new CryptoClient(
    {
      exchange: credentials.exchange ?? "",
      apiKey: credentials.apiKey ?? "",
      apiSecret: credentials.apiSecret ?? "",
      passphrase: credentials.passphrase,
    },
    fetchImpl,
  );
  try {
    const balances = await client.balances();
    if (balances.length === 0)
      return { success: false, accounts: [], errorMessage: "The exchange returned no balances." };
    const linked = linkExternalAccount({
      workspaceId,
      source: "crypto",
      externalAccountId: client.exchange,
      institution: client.exchange,
      currency: "ILS",
      maskedNumber: client.exchange,
      label: `Crypto (${client.exchange})`,
      kind: "other",
    });
    const accountNumber = linked.account.number;
    const securities: ScrapedSecurity[] = balances.map((balance) => ({
      accountNumber,
      equityNumber: balance.asset,
      name: `${balance.asset} (${client.exchange})`,
      type: "stock",
      currency: "ILS",
      symbol: balance.asset,
      quantity: balance.amount,
      value: balance.valueIls ?? 0,
      valueIls: balance.valueIls ?? null,
      costBasis: null,
      details: { exchange: client.exchange, quantity: balance.amount },
    }));
    return {
      success: true,
      accounts: [{ accountNumber, transactions: [], balanceOnly: true }],
      securities,
      securitiesAccounts: [accountNumber],
    };
  } catch (error) {
    if (error instanceof CryptoError) {
      console.error("[crypto] failed:", error.message);
      return {
        success: false,
        accounts: [],
        errorMessage: error.message,
        retryable: error.retryable,
      };
    }
    const message = redact(error instanceof Error ? error.message : String(error));
    console.error("[crypto] failed:", message);
    return { success: false, accounts: [], errorMessage: message };
  }
}
