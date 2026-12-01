import { expect, test } from "@playwright/test";

// P0 auth and access journey. The project runs last because it leaves app_users behind: every
// later request would require a session. The disposable e2e/.data folder is deleted at the next
// invocation, so this does not leak into another run.
const OWNER = { name: "Owner", username: "owner", password: "owner-password-123" };
const MEMBER = { name: "Member", username: "member", password: "member-password-123" };

test.describe("auth and access", () => {
  test.skip(({ isMobile }) => isMobile, "one browser is enough for the access journey");

  test.beforeAll(async ({ playwright }) => {
    const base = `http://127.0.0.1:${process.env.PENNY_E2E_PORT ?? 3100}`;
    const api = await playwright.request.newContext({
      baseURL: base,
      extraHTTPHeaders: { origin: base },
    });
    const complete = await api.put("/api/setup/onboarding", { data: { step: "complete" } });
    expect(complete.ok()).toBe(true);
    await api.dispose();
  });

  test("@p0 bootstrap, sign out and in, create a member and refuse owner-only access", async ({
    page,
    browser,
    baseURL,
  }) => {
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    const origin = baseURL!;

    await page.goto("/access");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // First run: create the owner. A retry may find the access table already enabled; sign in then.
    if (await page.getByLabel("Display name").isVisible()) {
      await page.getByLabel("Display name").fill(OWNER.name);
      await page.getByLabel(/Username/).fill(OWNER.username);
      await page.getByLabel(/Password/).fill(OWNER.password);
      await page.getByLabel("I have saved my credentials and want to enable user sign-in.").check();
      const createOwner = page.getByRole("button", { name: "Create owner and enable sign-in" });
      await expect(createOwner).toBeEnabled();
      await createOwner.click();
    } else {
      await page.getByLabel(/Username/).fill(OWNER.username);
      await page.getByLabel(/Password/).fill(OWNER.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
    }

    // The session lands on the app, not back on the access screen.
    await expect(page).not.toHaveURL(/\/access$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const cookies = await page.context().cookies(origin);
    const userCookie = cookies.find((cookie) => cookie.name === "penny-user");
    expect(userCookie, "the session must be an httpOnly cookie").toBeTruthy();
    expect(userCookie?.httpOnly).toBe(true);
    expect(userCookie?.sameSite).toBe("Strict");

    // Sign out, then a wrong password is refused and the right one restores the session.
    await page.goto("/access");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/access$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();

    await page.getByLabel(/Username/).fill(OWNER.username);
    await page.getByLabel(/Password/).fill("wrong-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByText("Could not complete. Check details or try again later."),
    ).toBeVisible();

    await page.getByLabel(/Username/).fill(OWNER.username);
    await page.getByLabel(/Password/).fill(OWNER.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).not.toHaveURL(/\/access$/);

    // Create a non-owner member from the owner session.
    await page.goto("/access");
    await page.getByLabel("Display name").fill(MEMBER.name);
    await page.getByLabel(/Username/).fill(MEMBER.username);
    await page.getByLabel(/Password/).fill(MEMBER.password);
    await page.getByRole("button", { name: "Create another user" }).click();
    await expect(page.getByText("Saved")).toBeVisible();

    // A separate context proves the member cannot read the household or use an owner-only action.
    const memberContext = await browser.newContext({ baseURL: origin, locale: "he-IL" });
    const login = await memberContext.request.post("/api/access", {
      headers: { origin },
      data: { action: "login", username: MEMBER.username, password: MEMBER.password },
    });
    expect(login.ok()).toBe(true);
    expect(login.headers()["set-cookie"]).toContain("penny-user=");

    const access = await memberContext.request.get("/api/access");
    expect(access.ok()).toBe(true);
    const accessBody = (await access.json()) as {
      user: { isAdmin: boolean } | null;
      users: unknown[];
      audit: unknown[];
    };
    expect(accessBody.user?.isAdmin).toBe(false);
    expect(accessBody.users).toEqual([]);
    expect(accessBody.audit).toEqual([]);

    const createUser = await memberContext.request.post("/api/access", {
      headers: { origin },
      data: { action: "create-user", ...MEMBER },
    });
    expect(createUser.status()).toBe(403);

    const transactions = await memberContext.request.get("/api/transactions");
    expect(transactions.status()).toBe(403);
    // The workspace list is filtered, not forbidden: a member with no workspace sees none.
    const workspaces = await memberContext.request.get("/api/workspaces");
    expect(workspaces.status()).toBe(200);
    expect(await workspaces.json()).toEqual([]);

    await memberContext.close();
    // The admin still sees the workspace list; the member request above could not.
    const adminWorkspaces = await page.context().request.get("/api/workspaces", {
      headers: { origin },
    });
    expect(adminWorkspaces.ok()).toBe(true);
    expect((await adminWorkspaces.json()).length).toBeGreaterThan(0);
  });
});
