import { expect, test } from "@playwright/test";

// P0: a phone opens Penny over plain http://<lan-ip>:41234. That origin is not a secure context,
// so crypto.randomUUID is missing. Before v1.1.1 every mutation threw before fetch; this spec
// removes randomUUID (and reports isSecureContext=false) to reproduce the LAN phone and proves a
// manual transaction still reaches the server.
const DESCRIPTION = "QA LAN HTTP 2468";

test.beforeAll(async ({ playwright }) => {
  const base = `http://127.0.0.1:${process.env.PENNY_E2E_PORT ?? 3100}`;
  const api = await playwright.request.newContext({
    baseURL: base,
    extraHTTPHeaders: { origin: base },
  });
  await api.put("/api/setup/onboarding", { data: { step: "complete" } });
  await api.dispose();
});

test.describe("LAN phone over HTTP", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop project covers the shared-state write");

  test.beforeEach(async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await page.addInitScript(() => {
      try {
        Object.defineProperty(window, "isSecureContext", { configurable: true, get: () => false });
        Object.defineProperty(window.crypto, "randomUUID", {
          configurable: true,
          value: undefined,
        });
      } catch {
        // An engine that refuses the override still runs the test; the helper's fallback is unit-tested.
      }
    });
  });

  test("@p0 manual transaction saves without crypto.randomUUID", async ({ page, request }) => {
    await page.goto("/transactions?add=1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.locator("#mt-amount").fill("42.50");
    await page.locator("#mt-desc").fill(DESCRIPTION);
    await page.getByRole("button", { name: "Add expense" }).click();

    await expect
      .poll(async () => {
        const res = await request.get(
          `/api/transactions?search=${encodeURIComponent(DESCRIPTION)}`,
        );
        return (await res.json()).total;
      })
      .toBeGreaterThanOrEqual(1);
  });
});
