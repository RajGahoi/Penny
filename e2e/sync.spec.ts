import { expect, test, type Page } from "@playwright/test";

// P0 sync stream: the in-app sync button opens an SSE stream and must leave the syncing state on
// every branch. The server orchestrator has its own integration tests; this spec exercises the
// browser-side parser, the dialog state machine, the OTP input and the 409 lock reply.

interface SyncHarness {
  calls: number;
  push: (chunk: string) => void;
  close: () => void;
  fail: () => void;
}

/**
 * Replaces only /api/sync with a readable stream we control from the test. Page.route buffers a
 * whole body, which cannot expose an intermediate 2FA state.
 */
async function installSyncStream(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __pennySync?: SyncHarness };
    w.__pennySync = {
      calls: 0,
      push: () => {},
      close: () => {},
      fail: () => {},
    };
    const original = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (!url.endsWith("/api/sync")) return original(input, init);

      const harness = w.__pennySync!;
      harness.calls += 1;
      let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          controller = c;
          harness.push = (text) => c.enqueue(new TextEncoder().encode(text));
          harness.close = () => c.close();
          harness.fail = () => c.error(new Error("stream failed"));
        },
      });
      init?.signal?.addEventListener("abort", () => {
        try {
          controller?.error(new DOMException("aborted", "AbortError"));
        } catch {
          // Already closed by the UI.
        }
      });
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        }),
      );
    };
  });
}

function sse(event: string, data: Record<string, unknown>): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

async function push(page: Page, chunk: string) {
  await page.evaluate((text) => {
    (window as unknown as { __pennySync: SyncHarness }).__pennySync.push(text);
  }, chunk);
}

async function calls(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __pennySync?: SyncHarness }).__pennySync?.calls ?? 0,
  );
}

test.describe("sync stream", () => {
  test.skip(({ isMobile }) => isMobile, "the sync button lives in the desktop top bar");
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 768, "the top bar is hidden on phones");

  test.beforeEach(async ({ page, request, baseURL }) => {
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    const complete = await request.put("/api/setup/onboarding", {
      headers: { origin: baseURL! },
      data: { step: "complete" },
    });
    expect(complete.ok()).toBe(true);
  });

  test("@p0 streams progress, stage copy and a complete summary", async ({ page }) => {
    await installSyncStream(page);
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Sync and categorize" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Syncing your accounts")).toBeVisible();
    expect(await calls(page)).toBe(1);

    await push(
      page,
      sse("plan", { providers: ["leumi"] }) +
        sse("provider-start", { provider: "leumi" }) +
        sse("stage", { stage: "categorizing" }),
    );
    await expect(dialog.getByText("Categorizing with AI…")).toBeVisible();

    await push(
      page,
      sse("provider-done", { provider: "leumi", ok: true, added: 2, updated: 1 }) +
        sse("complete", { added: 2, updated: 1, categorized: 1, aiWarning: null }),
    );
    await expect(dialog.getByText("Sync complete")).toBeVisible();
    await expect(dialog.getByText("2", { exact: true })).toBeVisible();
    // The successful stream is not retried blindly.
    expect(await calls(page)).toBe(1);
    await page.evaluate(() => {
      (window as unknown as { __pennySync: SyncHarness }).__pennySync.close();
    });
  });

  test("a provider error surfaces and the syncing state ends", async ({ page }) => {
    await installSyncStream(page);
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Sync and categorize" }).click();
    await expect(page.getByRole("dialog").getByText("Syncing your accounts")).toBeVisible();

    await push(
      page,
      sse("plan", { providers: ["leumi"] }) +
        sse("provider-start", { provider: "leumi" }) +
        sse("provider-done", {
          provider: "leumi",
          ok: false,
          errorMessage: "The bank paused syncing for now.",
        }),
    );
    await expect(page.getByText(/^leumi: The bank paused syncing/).first()).toBeVisible();
    expect(await calls(page)).toBe(1);

    // A terminal stream error ends the syncing state; the dialog closes and the button is usable.
    await push(page, sse("error", { message: "Sync stream failed" }));
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("button", { name: "Sync and categorize" })).toBeEnabled();
    expect(await calls(page)).toBe(1);
    await page.evaluate(() => {
      (window as unknown as { __pennySync: SyncHarness }).__pennySync.close();
    });
  });

  test("@p0 an interactive 2FA shows the code field and then completes", async ({ page }) => {
    await installSyncStream(page);
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Sync and categorize" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Syncing your accounts")).toBeVisible();

    await push(
      page,
      sse("plan", { providers: ["leumi"] }) +
        sse("provider-start", { provider: "leumi" }) +
        sse("provider-2fa-needed", { provider: "leumi", syncRunId: 42 }),
    );
    await expect(dialog.getByRole("textbox", { name: "One-time code" })).toBeVisible();
    await expect(dialog.getByText("Enter the one-time code we just sent you")).toBeVisible();

    await push(
      page,
      sse("provider-done", { provider: "leumi", ok: true, added: 1, updated: 0 }) +
        sse("complete", { added: 1, updated: 0, categorized: 0, aiWarning: null }),
    );
    await expect(dialog.getByText("Sync complete")).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { __pennySync: SyncHarness }).__pennySync.close();
    });
  });

  test("the manual 2FA branch names the popup instead of an input", async ({ page }) => {
    await installSyncStream(page);
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Sync and categorize" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Syncing your accounts")).toBeVisible();

    await push(
      page,
      sse("plan", { providers: ["leumi"] }) +
        sse("provider-start", { provider: "leumi" }) +
        sse("provider-2fa-manual", { provider: "leumi" }),
    );
    await expect(dialog.getByText("Solve the 2FA in the popup window")).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "One-time code" })).toHaveCount(0);

    await push(
      page,
      sse("provider-done", { provider: "leumi", ok: true }) +
        sse("complete", { added: 0, updated: 0, categorized: 0 }),
    );
    await page.evaluate(() => {
      (window as unknown as { __pennySync: SyncHarness }).__pennySync.close();
    });
  });

  test("a 409 sync-running reply exits the syncing state", async ({ page }) => {
    await page.route("**/api/sync", (route) =>
      route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: "sync-running" }),
      }),
    );
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Sync and categorize" }).click();
    await expect(page.getByText(/A sync is already running/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sync and categorize" })).toBeEnabled();
  });
});
