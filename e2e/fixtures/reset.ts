import { expect, type APIRequestContext } from "@playwright/test";

/**
 * Clears household data through the guarded reset endpoint. The server must run with PENNY_E2E=1
 * (playwright.config.ts sets it); a normal build answers 404, so this helper cannot touch a real
 * installation.
 */
export async function resetHousehold(request: APIRequestContext, origin: string): Promise<void> {
  const response = await request.post("/api/e2e/reset", { headers: { origin } });
  expect(response.status(), "the E2E reset endpoint must be enabled in the test server").toBe(200);
}
