import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppLockCard } from "@/components/settings/app-lock-card";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

function lockStatus(enabled = false) {
  return stubFetch((input, init) => {
    const url = String(input);
    if (url === "/api/lock" && init?.method === "POST") {
      return jsonResponse({ ok: true, recoveryCode: "AAAAA-BBBBB-CCCCC-DDDDD-EEEEE" });
    }
    if (url === "/api/lock") {
      return jsonResponse({ enabled, idleMinutes: 15, passkeys: [] });
    }
    return jsonResponse({});
  });
}

describe("AppLockCard", () => {
  it("enables the lock and shows the recovery code exactly once", async () => {
    lockStatus(false);
    renderWithQuery(<AppLockCard />);

    expect(await screen.findByText("settings.privacy.lockTitle")).toBeInTheDocument();
    const enable = screen.getByRole("button", { name: "settings.privacy.lockEnable" });
    expect(enable).toBeDisabled();

    await userEvent.type(
      screen.getByLabelText("settings.privacy.lockSecret"),
      "long-enough-secret",
    );
    expect(enable).toBeEnabled();
    await userEvent.click(enable);

    expect(await screen.findByTestId("recovery-code")).toHaveTextContent(
      "AAAAA-BBBBB-CCCCC-DDDDD-EEEEE",
    );
    expect(screen.getByText("settings.privacy.recoveryShown")).toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    lockStatus(false);
    const { container } = renderWithQuery(<AppLockCard />);
    await screen.findByText("settings.privacy.lockTitle");
    await expectNoSeriousA11yViolations(container);
  });
});
