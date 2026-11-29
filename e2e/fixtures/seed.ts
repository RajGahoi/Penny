import { expect, type APIRequestContext } from "@playwright/test";

export interface SeedTransaction {
  date: string;
  description: string;
  amount: number;
  account?: string;
  category?: string;
}

/**
 * Seeds transactions through the real manual-entry route, so the data goes through the same
 * validation the app uses. Call resetHousehold first when the spec needs a known dataset.
 */
export async function seedTransactions(
  request: APIRequestContext,
  rows: SeedTransaction[],
): Promise<void> {
  for (const row of rows) {
    const response = await request.post("/api/transactions/manual", {
      data: {
        date: row.date,
        description: row.description,
        amount: row.amount,
        account: row.account ?? "E2E Checking",
        category: row.category,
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
