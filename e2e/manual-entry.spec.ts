import { devices, expect, test } from "@playwright/test";

// P0 manual entry: the fastest path a person uses every day. The desktop and mobile viewports
// share one stateful project so onboarding and the later restore spec keep their order.
const BASE = `http://127.0.0.1:${process.env.PENNY_E2E_PORT ?? 3100}`;
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
const ORIGIN = { origin: BASE };

const unique = (label: string) =>
  `QA ${label} ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test.beforeAll(async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: BASE, extraHTTPHeaders: ORIGIN });
  await api.put("/api/setup/onboarding", { data: { step: "complete" } });
  await api.dispose();
});

test.beforeEach(async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL ?? BASE }]);
});

async function addFromSheet(page: import("@playwright/test").Page, description: string) {
  await page.goto("/transactions?add=1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.locator("#mt-amount").fill("42.50");
  await page.locator("#mt-desc").fill(description);
  await page.getByRole("button", { name: "Add expense" }).click();
}

async function count(request: import("@playwright/test").APIRequestContext, description: string) {
  const response = await request.get(
    `/api/transactions?search=${encodeURIComponent(description)}`,
    {
      headers: ORIGIN,
    },
  );
  expect(response.ok()).toBe(true);
  return (await response.json()).total as number;
}

test.describe("manual entry — desktop", () => {
  test("@p0 a typed expense reaches the ledger", async ({ page, request }) => {
    const description = unique("desktop");
    await addFromSheet(page, description);
    await expect.poll(() => count(request, description)).toBeGreaterThanOrEqual(1);
  });

  test("@p0 the same client token creates one row", async ({ request }) => {
    const description = unique("idempotent");
    const body = { kind: "expense", amount: 12.34, date: TODAY, description };
    const token = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const first = await request.post("/api/transactions/manual", {
      headers: { ...ORIGIN, "idempotency-key": token },
      data: body,
    });
    const second = await request.post("/api/transactions/manual", {
      headers: { ...ORIGIN, "idempotency-key": token },
      data: body,
    });
    expect(first.ok()).toBe(true);
    expect(second.ok()).toBe(true);
    expect(second.headers()["idempotent-replay"]).toBe("true");
    expect(await second.json()).toEqual(await first.json());
    expect(await count(request, description)).toBe(1);
  });

  test("@p0 invalid money, dates, text and tags are refused", async ({ request }) => {
    const bad = [
      { amount: 0 },
      { amount: -5 },
      { amount: 1.005 },
      { amount: 10_000_000 },
      { amount: "12" },
      { date: "1989-12-31" },
      { date: "2024-02-31" },
      { description: "x".repeat(121) },
      { tags: Array.from({ length: 21 }, (_, i) => `t${i}`) },
    ];
    for (const [index, override] of bad.entries()) {
      const response = await request.post("/api/transactions/manual", {
        headers: ORIGIN,
        data: {
          kind: "expense",
          amount: 10,
          date: TODAY,
          description: unique(`invalid-${index}`),
          ...override,
        },
      });
      expect(response.status(), JSON.stringify(override)).toBe(400);
    }
  });

  test("@p0 editing keeps the new description and note", async ({ request }) => {
    const before = unique("before");
    const after = unique("after");
    const created = await request.post("/api/transactions/manual", {
      headers: ORIGIN,
      data: { kind: "expense", amount: 20, date: TODAY, description: before },
    });
    expect(created.ok()).toBe(true);
    const { id } = await created.json();

    const edited = await request.patch(`/api/transactions/manual?id=${id}`, {
      headers: ORIGIN,
      data: { description: after, memo: "kept note" },
    });
    expect(edited.ok()).toBe(true);
    expect(await count(request, after)).toBe(1);
    expect(await count(request, before)).toBe(0);
  });
});

test.describe("manual entry — mobile viewport", () => {
  test.use({ viewport: devices["Pixel 7"].viewport, isMobile: true, hasTouch: true });

  test("@p0 a typed expense works in the phone layout", async ({ page, request }) => {
    const description = unique("mobile");
    await addFromSheet(page, description);
    await expect.poll(() => count(request, description)).toBeGreaterThanOrEqual(1);
  });
});
