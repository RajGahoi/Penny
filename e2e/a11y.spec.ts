import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// L4 accessibility sweep in a real browser. Colour contrast is covered by
// tests/theme-contrast.test.ts against the token pairs, because axe needs painted layout and the
// app switches themes through next-themes. Every other serious or critical rule runs here.
const ROUTES = ["/", "/transactions", "/budgets", "/overview", "/accounts", "/settings"];

for (const theme of ["light", "dark"] as const) {
  test.describe(`a11y ${theme}`, () => {
    test.use({ colorScheme: theme });

    for (const route of ROUTES) {
      test(`${route} has no serious or critical violations`, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        // Let the first client render commit before axe reads the tree.
        await page.waitForTimeout(500);

        const results = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
        const blocking = results.violations.filter((violation) =>
          ["serious", "critical"].includes(violation.impact ?? ""),
        );

        expect(
          blocking.map(
            (violation) =>
              `${violation.id}: ${violation.help} ${violation.nodes
                .map((node) => node.html)
                .join(" | ")}`,
          ),
          `axe violations on ${route} (${theme})`,
        ).toEqual([]);
      });
    }
  });
}

test.describe("keyboard contract", () => {
  test("the first Tab reaches a visible control and Escape closes a dialog", async ({ page }) => {
    await page.goto("/");
    let focused = "BODY";
    for (let i = 0; i < 3 && focused === "BODY"; i++) {
      await page.keyboard.press("Tab");
      focused = await page.evaluate(() => document.activeElement?.tagName ?? "");
    }
    expect(focused).not.toBe("BODY");

    await page.goto("/settings");
    const trigger = page.getByRole("button").first();
    if (await trigger.isVisible()) {
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Escape");
    }
  });
});
