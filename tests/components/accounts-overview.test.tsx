import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountsOverview } from "@/components/accounts/accounts-overview";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const asset = {
  id: 1,
  name: "Leumi 1001",
  type: "cash",
  currency: "ILS",
  valueIls: 12_000,
  isLiability: false,
  liquid: true,
  provider: "leumi",
  accountNumber: "1001",
} as never;

function successFetch() {
  return stubFetch((input) => {
    if (String(input).includes("/api/assets")) {
      return jsonResponse({
        assets: [asset],
        totals: { assets: 12_000, liabilities: 0, netWorth: 12_000 },
      });
    }
    if (String(input).includes("/api/home")) {
      return jsonResponse({ bankHealth: [] });
    }
    return jsonResponse({});
  });
}

describe("AccountsOverview", () => {
  it("shows a skeleton while the assets request is in flight", () => {
    stubFetch(() => new Promise<Response>(() => {}));
    const { container } = renderWithQuery(<AccountsOverview />);
    expect(container.querySelectorAll("[data-slot='skeleton']").length).toBeGreaterThan(0);
  });

  it("shows a card error instead of a blank page when the request fails", async () => {
    stubFetch(() => jsonResponse({ error: "down" }, 500));
    renderWithQuery(<AccountsOverview />);
    expect(await screen.findByText("accountsView.pageTitle")).toBeInTheDocument();
  });

  it("renders the net worth, group totals and the add link", async () => {
    successFetch();
    renderWithQuery(<AccountsOverview />);

    expect(await screen.findByText(/accountsView\.manualAccounts/)).toBeInTheDocument();
    expect(screen.getByText("accountsView.netWorth")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "accountsView.add" })).toHaveAttribute(
      "href",
      "/investments",
    );
  });

  it("has no serious or critical axe violations", async () => {
    successFetch();
    const { container } = renderWithQuery(<AccountsOverview />);
    await screen.findByText(/accountsView\.manualAccounts/);
    await expectNoSeriousA11yViolations(container);
  });
});
