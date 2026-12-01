import { expect, type APIRequestContext } from "@playwright/test";

export interface SeedTransaction {
  date: string;
  description: string;
  amount: number;
  account?: string;
  /** A real category id: the manual route validates the category kind against the amount. */
  categoryId?: number;
}

/**
 * Seeds transactions through the real manual-entry route, so the data goes through the same
 * validation the app uses. Every write carries the same-origin Origin header the proxy requires;
 * without it the server correctly answers 403 and the dataset looks empty instead of failing.
 * Call resetHousehold first when the spec needs a known dataset.
 */
export async function seedTransactions(
  request: APIRequestContext,
  rows: SeedTransaction[],
  origin: string,
): Promise<void> {
  for (const row of rows) {
    const response = await request.post("/api/transactions/manual", {
      headers: { origin },
      data: {
        date: row.date,
        description: row.description,
        // The manual route takes a positive amount and a kind; the fixture keeps accounting signs.
        kind: row.amount < 0 ? "expense" : "income",
        amount: Math.abs(row.amount),
        // "cash" is the one account the manual route accepts without a bank connection.
        account: row.account ?? "cash",
        categoryId: row.categoryId,
      },
    });
    expect(response.ok(), `seed ${row.description}: ${await response.text()}`).toBeTruthy();
  }
}

/** The standard tiny dataset: one expense, one income, one duplicate-looking charge. */
export const DEMO_ROWS: SeedTransaction[] = [
  { date: "2026-01-03", description: "E2E Groceries", amount: -84.9 },
  { date: "2026-01-04", description: "E2E Salary", amount: 12000 },
  { date: "2026-01-05", description: "E2E Groceries", amount: -84.9 },
];
