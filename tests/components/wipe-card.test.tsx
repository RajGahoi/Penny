import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { WipeCard } from "@/components/settings/wipe-card";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

function wipeFetch() {
  return stubFetch((input, init) => {
    const url = String(input);
    if (url === "/api/lock") return jsonResponse({ enabled: false, idleMinutes: 15, passkeys: [] });
    if (url === "/api/data/wipe" && init?.method === "POST") {
      return jsonResponse({ error: "wrong" }, 401);
    }
    return jsonResponse({});
  });
}

describe("WipeCard", () => {
  it("stays disabled until the exact confirmation word, then shows the server error", async () => {
    wipeFetch();
    renderWithQuery(<WipeCard />);

    const confirm = await screen.findByLabelText(/settings\.privacy\.wipeConfirm/);
    const submit = screen.getByRole("button", { name: "settings.privacy.wipeCta" });
    expect(submit).toBeDisabled();

    await userEvent.type(confirm, "delete");
    expect(submit).toBeDisabled();
    await userEvent.clear(confirm);
    await userEvent.type(confirm, "מחיקה");
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("settings.privacy.lockError_wrong");
  });

  it("has no serious or critical axe violations", async () => {
    wipeFetch();
    const { container } = renderWithQuery(<WipeCard />);
    await screen.findByLabelText(/settings\.privacy\.wipeConfirm/);
    await expectNoSeriousA11yViolations(container);
  });
});
