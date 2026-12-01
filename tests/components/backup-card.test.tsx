import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BackupCard } from "@/components/settings/backup-card";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

function backupFetch() {
  return stubFetch((input, init) => {
    const url = String(input);
    if (url === "/api/lock") return jsonResponse({ enabled: false, idleMinutes: 15, passkeys: [] });
    if (url === "/api/backup" && init?.method === "POST") {
      return jsonResponse({ error: "weakPassphrase" }, 400);
    }
    if (url === "/api/backup") return jsonResponse({ backups: [] });
    return jsonResponse({});
  });
}

describe("BackupCard", () => {
  it("refuses a short passphrase and posts the backup request once it is long enough", async () => {
    const fetchMock = backupFetch();
    renderWithQuery(<BackupCard />);

    const passphrase = await screen.findByLabelText("settings.data.backupPassphrase");
    const download = screen.getByRole("button", { name: "settings.data.backupDownload" });
    expect(download).toBeDisabled();

    await userEvent.type(passphrase, "short");
    expect(download).toBeDisabled();
    await userEvent.type(passphrase, "-and-long");
    expect(download).toBeEnabled();

    await userEvent.click(download);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => (call[1] as RequestInit)?.method === "POST")).toBe(
        true,
      ),
    );
    const post = fetchMock.mock.calls.find((call) => (call[1] as RequestInit)?.method === "POST");
    expect(JSON.parse(String((post?.[1] as RequestInit).body))).toMatchObject({
      passphrase: "short-and-long",
    });
  });

  it("has no serious or critical axe violations", async () => {
    backupFetch();
    const { container } = renderWithQuery(<BackupCard />);
    await screen.findByLabelText("settings.data.backupPassphrase");
    await expectNoSeriousA11yViolations(container);
  });
});
