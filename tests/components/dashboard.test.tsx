import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/components/dashboard/dashboard";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

vi.mock("@/components/layout/app-shell", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

vi.mock("@/components/studio-provider", () => ({
  useStudio: () => ({
    preferences: {
      accent: "teal",
      density: "comfortable",
      layout: "cards",
      motion: true,
      chart: "donut",
      showChart: true,
      showJourney: true,
    },
    save: vi.fn(),
    resolvedStudioTheme: "pearl",
  }),
}));

const settings = {
  household: {
    members: [],
    incomeShape: null,
    moneyStyle: null,
    gentleMode: false,
    gentleSuggestionDismissed: false,
    welcomeDismissed: true,
    events: [],
  },
};

describe("Dashboard", () => {
  it("shows one retryable error card when the dashboard data cannot load", async () => {
    stubFetch(() => jsonResponse({ error: "down" }, 500));
    renderWithQuery(<Dashboard />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("dataState.error");
    expect(screen.getByRole("button", { name: "dataState.retry" })).toBeInTheDocument();
  });

  it("starts an empty install from the connect prompt, not an empty chart", async () => {
    stubFetch((input) => {
      const url = String(input);
      if (url.startsWith("/api/settings")) return jsonResponse(settings);
      if (url.startsWith("/api/summary")) {
        return jsonResponse({ categoriesWithData: [], totalBudget: 0, periodTotal: 0 });
      }
      if (url.startsWith("/api/transactions")) return jsonResponse({ transactions: [], total: 0 });
      if (url.startsWith("/api/integrations")) return jsonResponse([]);
      if (url.startsWith("/api/budgets/moves")) return jsonResponse([]);
      return jsonResponse({});
    });

    renderWithQuery(<Dashboard />);

    expect(await screen.findByText("dataState.title")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /dataState.connect/ })).toHaveAttribute(
      "href",
      "/settings/bank",
    );
  });

  it("has no serious or critical axe violations", async () => {
    stubFetch((input) => {
      const url = String(input);
      if (url.startsWith("/api/settings")) return jsonResponse(settings);
      if (url.startsWith("/api/summary")) {
        return jsonResponse({ categoriesWithData: [], totalBudget: 0, periodTotal: 0 });
      }
      if (url.startsWith("/api/transactions")) return jsonResponse({ transactions: [], total: 0 });
      if (url.startsWith("/api/integrations")) return jsonResponse([]);
      if (url.startsWith("/api/budgets/moves")) return jsonResponse([]);
      return jsonResponse({});
    });

    const { container } = renderWithQuery(<Dashboard />);
    await screen.findByText("dataState.title");

    await expectNoSeriousA11yViolations(container);
  });
});
