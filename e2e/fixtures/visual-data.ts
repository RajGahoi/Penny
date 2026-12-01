import { expect, type APIRequestContext } from "@playwright/test";
import { resetHousehold } from "./reset";
import { seedTransactions } from "./seed";

/**
 * Builds the same household for every visual run: fixed dates, fixed merchants, one budget per
 * seeded category. The caller fixes the browser clock to VISUAL_NOW, so the screenshots do not
 * depend on the day they run.
 */
export async function seedVisualHousehold(
  request: APIRequestContext,
  origin: string,
): Promise<void> {
  await resetHousehold(request, origin);
  const complete = await request.put("/api/setup/onboarding", {
    headers: { origin },
    data: { step: "complete" },
  });
  expect(complete.ok(), await complete.text()).toBe(true);

  const categories = (await (
    await request.get("/api/categories?kind=expense", { headers: { origin } })
  ).json()) as { id: number; name: string }[];
  const byName = new Map(categories.map((category) => [category.name, category.id]));
  const categoryId = (name: string) => byName.get(name);

  await seedTransactions(
    request,
    [
      {
        date: "2026-01-02",
        description: "Visual Market",
        amount: -126.4,
        categoryId: categoryId("Groceries"),
      },
      {
        date: "2026-01-03",
        description: "Visual Coffee",
        amount: -18,
        categoryId: categoryId("Dining"),
      },
      {
        date: "2026-01-04",
        description: "Visual Fuel",
        amount: -240.9,
        categoryId: categoryId("Transport"),
      },
      { date: "2026-01-05", description: "Visual Salary", amount: 14800 },
      {
        date: "2026-01-06",
        description: "Visual Pharmacy",
        amount: -64.2,
        categoryId: categoryId("Health"),
      },
      {
        date: "2026-01-08",
        description: "Visual Rent",
        amount: -4200,
        categoryId: categoryId("Housing"),
      },
      {
        date: "2026-01-10",
        description: "Visual Bookshop",
        amount: -89.9,
        categoryId: categoryId("Fun"),
      },
      {
        date: "2026-01-11",
        description: "Visual Market",
        amount: -132.7,
        categoryId: categoryId("Groceries"),
      },
    ],
    origin,
  );

  const budgeted = categories.filter((category) => categoryId(category.name) != null).slice(0, 4);
  for (const category of budgeted) {
    const saved = await request.put("/api/budgets", {
      headers: { origin },
      data: { categoryId: category.id, amount: 900 + category.id * 25 },
    });
    expect(saved.ok(), `budget ${category.name}: ${await saved.text()}`).toBe(true);
  }
}
