import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { MARKETS } from "@/lib/markets";
import { getQuotes } from "@/server/markets/quotes";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { listWatchedSymbols } from "@/server/db/queries/market-watchlist";
import { evaluatePriceAlerts, listPriceAlerts } from "@/server/db/queries/price-alerts";
import type { MarketsPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export const GET = handle("markets", async (request: Request) => {
  const watched = listWatchedSymbols(getWorkspaceIdFromRequest(request));
  const workspaceId = getWorkspaceIdFromRequest(request);
  const quotes = await getQuotes([
    ...MARKETS.map((m) => m.symbol),
    ...watched,
    ...listPriceAlerts(workspaceId).map((alert) => alert.symbol),
  ]);
  evaluatePriceAlerts(workspaceId, quotes);
  const payload: MarketsPayload = {
    items: [
      ...MARKETS.map((m) => ({ ...m, quote: quotes.get(m.symbol.toUpperCase()) ?? null })),
      // Watched symbols carry their own name from the quote: there is no translation for a ticker someone typed.
      ...watched.map((symbol) => ({
        symbol,
        key: symbol,
        group: "watch",
        quote: quotes.get(symbol.toUpperCase()) ?? null,
      })),
    ],
  };
  return NextResponse.json(payload);
});
