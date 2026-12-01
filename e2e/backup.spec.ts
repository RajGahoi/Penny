import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { resetHousehold } from "./fixtures/reset";
import { seedTransactions } from "./fixtures/seed";

// P0 backup journey: download the encrypted backup, lose a row, restore it. The restore replaces
// the whole database, so this project runs after profiles and resets its own household first.
const PASSPHRASE = "e2e backup passphrase";
const ROW = "P0 Backup Row";

test.describe("backup and restore", () => {
  test.skip(({ isMobile }) => isMobile, "the backup card is a desktop settings screen");

  test.beforeEach(async ({ page, request, baseURL }) => {
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL! }]);
    await resetHousehold(request, baseURL!);
    const complete = await request.put("/api/setup/onboarding", {
      headers: { origin: baseURL! },
      data: { step: "complete" },
    });
    expect(complete.ok()).toBe(true);
    await seedTransactions(
      request,
      [{ date: "2026-01-12", description: ROW, amount: -42.5 }],
      baseURL!,
    );
  });

  async function downloadBackup(page: import("@playwright/test").Page, target: string) {
    await page.goto("/settings/bank");
    await page.locator("#backup-passphrase").fill(PASSPHRASE);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download backup" }).click();
    const download = await downloadPromise;
    await download.saveAs(target);
    expect(fs.statSync(target).size).toBeGreaterThan(0);
    return download.suggestedFilename();
  }

  test("@p0 download, lose a row, restore it from the encrypted file", async ({
    page,
    request,
    baseURL,
  }, testInfo) => {
    const file = testInfo.outputPath("penny-e2e.pennybak");
    const name = await downloadBackup(page, file);
    expect(name).toMatch(/^penny-backup-.*\.pennybak$/);

    const before = await (
      await request.get("/api/transactions?search=P0%20Backup&limit=10", {
        headers: { origin: baseURL! },
      })
    ).json();
    expect(before.total).toBe(1);
    const id = before.transactions[0].id as number;
    const removed = await request.delete(`/api/transactions/manual?id=${id}`, {
      headers: { origin: baseURL! },
    });
    expect(removed.ok()).toBe(true);
    expect(
      (
        await (
          await request.get("/api/transactions?search=P0%20Backup&limit=10", {
            headers: { origin: baseURL! },
          })
        ).json()
      ).total,
    ).toBe(0);

    await page.locator("#backup-file").setInputFiles(file);
    await page.locator("#backup-passphrase").fill(PASSPHRASE);
    await page.getByLabel(/I understand the current data will be replaced/).check();
    const restoreResponse = page.waitForResponse(
      (response) =>
        response.url().includes("/api/backup/restore") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    const response = await restoreResponse;
    if (response.status() !== 200) throw new Error(await response.text());
    await expect(page.getByText(/Restore finished/)).toBeVisible();

    await expect
      .poll(
        async () =>
          (
            await (
              await request.get("/api/transactions?search=P0%20Backup&limit=10", {
                headers: { origin: baseURL! },
              })
            ).json()
          ).total,
      )
      .toBe(1);

    // The restored row still has its amount and account.
    const restored = await (
      await request.get("/api/transactions?search=P0%20Backup&limit=10", {
        headers: { origin: baseURL! },
      })
    ).json();
    expect(restored.transactions[0].chargedAmount).toBe(-42.5);
  });

  test("@p0 a wrong passphrase and a corrupt file are refused before anything changes", async ({
    page,
    request,
    baseURL,
  }, testInfo) => {
    const file = testInfo.outputPath("penny-e2e.pennybak");
    await downloadBackup(page, file);

    // A valid backup with the wrong passphrase: 401 from the API, translated by the card.
    await page.locator("#backup-file").setInputFiles(file);
    await page.locator("#backup-passphrase").fill("definitely wrong passphrase");
    await page.getByLabel(/I understand the current data will be replaced/).check();
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect(page.getByText("That passphrase does not open this file.")).toBeVisible();

    // Anything that is not a Penny backup: refused as a damaged file, still 4xx, never a 5xx.
    const corrupt = testInfo.outputPath("not-a-backup.pennybak");
    fs.writeFileSync(corrupt, Buffer.from("this is not an encrypted penny database"));
    await page.locator("#backup-file").setInputFiles(corrupt);
    await page.locator("#backup-passphrase").fill(PASSPHRASE);
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect(
      page.getByText("This is not a Penny backup, or the file is damaged."),
    ).toBeVisible();

    // The untouched household still has its row.
    expect(
      (
        await (
          await request.get("/api/transactions?search=P0%20Backup&limit=10", {
            headers: { origin: baseURL! },
          })
        ).json()
      ).total,
    ).toBe(1);
  });
});
