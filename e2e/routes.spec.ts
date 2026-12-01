import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { CORE_ROUTES } from "./fixtures/core-routes";

// State routes have their own specs; they must not be swept from an arbitrary state.
const STATE_ROUTES = new Set(["/setup", "/welcome", "/lock", "/profiles", "/access"]);
const SCRIPT = process.env.npm_lifecycle_event ?? "";
const FULL =
  process.env.PENNY_ROUTE_TIER === "full" || SCRIPT === "e2e:full" || SCRIPT === "test:e2e:full";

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
      const route = prefix || "/";
      if (!STATE_ROUTES.has(route)) routes.push(route);
    }
  }
  return routes;
}

const TIER_A_ROUTES = discoverRoutes(path.resolve(process.cwd(), "src", "app")).sort();

async function expectHealthyPage(page: Page, route: string) {
  const response = await page.goto(route);
  expect(response?.status(), `${route} must return 200`).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1 }),
    `${route} needs exactly one H1`,
  ).toHaveCount(1);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `${route} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(1);

  const body = await page.locator("body").innerText();
  expect(body, `${route} rendered a framework error`).not.toMatch(
    /Application error|Unhandled Runtime Error|missing required error components/i,
  );
}

test.beforeAll(async ({ playwright }) => {
  const base = `http://127.0.0.1:${process.env.PENNY_E2E_PORT ?? 3100}`;
  const api = await playwright.request.newContext({
    baseURL: base,
    extraHTTPHeaders: { origin: base },
  });
  const response = await api.put("/api/setup/onboarding", { data: { step: "complete" } });
  expect(response.ok()).toBe(true);
  await api.dispose();
});

test.describe.configure({ mode: "serial" });

test.describe("core routes (PR tier)", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the phone layout has its own project");
  });

  for (const route of CORE_ROUTES) {
    test(`@p0 ${route} renders without layout drift`, async ({ page }) => {
      await expectHealthyPage(page, route);
    });
  }
});

test.describe("all static routes (nightly tier)", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!FULL, "set PENNY_ROUTE_TIER=full in the nightly job");
    test.skip(testInfo.project.name !== "desktop", "one viewport is enough for the sweep");
  });

  test("the discovered route set is not accidentally empty", () => {
    expect(TIER_A_ROUTES.length).toBeGreaterThan(CORE_ROUTES.length);
  });

  for (const route of TIER_A_ROUTES) {
    test(`${route} renders`, async ({ page }) => {
      test.slow();
      await expectHealthyPage(page, route);
    });
  }
});
