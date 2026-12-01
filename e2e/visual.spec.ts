import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { seedVisualHousehold } from "./fixtures/visual-data";
import { VISUAL_COMBINATIONS, VISUAL_NOW, VISUAL_ROUTES } from "./fixtures/visual-routes";

// Visual regression on a fixed clock, a fixed household and the pinned Linux Playwright image.
// Baselines are generated only in that container: `npm run visual:update`. On a developer machine
// without baselines the whole suite skips instead of producing a wrong reference for CI.
const ENABLED = process.env.PENNY_VISUAL === "1";

function discoverRoutes(dir: string, prefix = ""): string[] {
  const routes: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name.startsWith("[") || entry.name === "api") continue;
      routes.push(
        ...discoverRoutes(
          path.join(dir, entry.name),
          `${prefix}/${entry.name}`.replace(/\/+$/, ""),
        ),
      );
    } else if (entry.name === "page.tsx") {
      routes.push(prefix || "/");
    }
  }
  return routes;
}

const DISCOVERED = new Set(discoverRoutes(path.resolve(process.cwd(), "src", "app")));
const slug = (route: string) =>
  route === "/" ? "home" : route.replace(/^\//, "").replace(/\//g, "-");

// Baselines are generated and compared only in the Linux Playwright image (PENNY_VISUAL=1).
test.skip(!ENABLED, "Linux visual image only");

test.describe("visual regression", () => {
  test.beforeAll(async ({ request, baseURL }) => {
    await seedVisualHousehold(request, baseURL!);
  });

  test("every visual route exists in the page tree", () => {
    const missing = VISUAL_ROUTES.filter((route) => !DISCOVERED.has(route));
    expect(missing, "visual-routes.ts must name real page.tsx routes").toEqual([]);
  });

  for (const combination of VISUAL_COMBINATIONS) {
    test.describe(combination.name, () => {
      test.use({
        viewport: combination.viewport,
        colorScheme: combination.colorScheme,
        reducedMotion: "reduce",
      });

      for (const route of VISUAL_ROUTES) {
        test(`${route} matches its baseline`, async ({ page, baseURL }) => {
          await page
            .context()
            .addCookies([{ name: "home_view", value: "detailed", url: baseURL! }]);
          // The update banner is live external state and shifts the whole page when GitHub answers.
          // It is not part of any screen under test; pin it off for every comparison.
          await page.route("**/api/update", (route) =>
            route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ update: null }),
            }),
          );
          await page.clock.install({ time: VISUAL_NOW });
          await page.goto(route);
          await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
          // A cold server (the update run) paints skeletons after the H1. Waiting for the data
          // requests and fonts to settle is what keeps a baseline from capturing a loading state.
          await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(300);
          await page.addStyleTag({
            content:
              "[data-testid='update-banner']{display:none!important}*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;caret-color:transparent!important}",
          });

          await expect(page).toHaveScreenshot(`${slug(route)}-${combination.name}.png`, {
            animations: "disabled",
            caret: "hide",
            // 0.1% absorbs subpixel text antialiasing; a real layout or color change is far bigger.
            maxDiffPixelRatio: 0.001,
            threshold: 0.2,
            mask: [
              page.locator(
                "time, [data-live-clock], [data-relative-date], [data-testid='alert-badge']",
              ),
            ],
          });
        });
      }
    });
  }
});
