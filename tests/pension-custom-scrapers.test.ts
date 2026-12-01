import { describe, expect, it, vi } from "vitest";

// L1: the custom scraper entry point. It must always close the browser and turn a page failure into
// a failed outcome instead of throwing through the sync worker. Chromium is stubbed; no institution
// is contacted.
const launch = vi.hoisted(() => vi.fn());
const close = vi.hoisted(() => vi.fn());

vi.mock("puppeteer", () => ({ default: {} }));
vi.mock("puppeteer-extra", () => ({
  addExtra: () => ({ use: () => {}, launch }),
}));
vi.mock("puppeteer-extra-plugin-stealth", () => ({ default: () => ({}) }));

describe("scrapeCustom", () => {
  it("returns a failed outcome and closes the browser when the page cannot open", async () => {
    close.mockResolvedValue(undefined);
    launch.mockResolvedValue({
      newPage: async () => {
        throw new Error("page crashed");
      },
      close,
    });
    const { scrapeCustom } = await import("@/server/pension/custom-scrapers");
    const outcome = await scrapeCustom("harel", {
      credentials: { username: "u", password: "p" },
      headless: true,
    } as never);

    expect(outcome.success).toBe(false);
    expect(outcome.accounts).toEqual([]);
    expect(outcome.errorMessage).toMatch(/page crashed/);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
