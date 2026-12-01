import { expect, test } from "@playwright/test";
import { resetHousehold } from "./fixtures/reset";

// P0 text import: paste rows, inspect the preview, save, verify the transaction and undo it.
// The smart sheet path needs no AI provider and no real bank.
const PASTE = [
  "date\tdescription\tamount\taccount",
  "2026-01-05\tQA Text Import 8421\t84.90\tcash",
  "2026-01-06\tQA Text Import 8422\t-120.00\tcash",
].join("\n");

test.describe("text import", () => {
  test.beforeEach(async ({ page, request, baseURL }) => {
    const headers = { origin: baseURL! };
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await resetHousehold(request, baseURL!);
    const complete = await request.put("/api/setup/onboarding", {
      headers,
      data: { step: "complete" },
    });
    expect(complete.ok()).toBe(true);
  });

  test("@p0 paste, preview, save, verify and undo", async ({ page, request }) => {
    await page.goto("/settings/bank?mode=manual");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const paste = page.getByLabel("Paste your rows here");
    await paste.fill(PASTE);
    await page.getByRole("button", { name: "Load rows" }).click();

    // Preview: two editable rows, both ready to save.
    await expect(page.getByRole("table", { name: "Import rows" })).toBeVisible();
    await expect(page.getByText("2 rows ready")).toBeVisible();

    await page.getByRole("button", { name: "Save 2 transactions" }).click();
    await expect(page.getByText(/Saved 2 transactions/)).toBeVisible();

    const saved = await (
      await request.get("/api/transactions?search=QA%20Text%20Import&limit=10")
    ).json();
    expect(saved.total).toBe(2);

    // The toast action removes the same rows that were just saved.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect
      .poll(
        async () =>
          (await (await request.get("/api/transactions?search=QA%20Text%20Import&limit=10")).json())
            .total,
      )
      .toBe(0);
  });
});
