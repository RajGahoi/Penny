import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetGoals } from "@/components/dashboard/budget-goals";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

describe("BudgetGoals", () => {
  it("renders empty state by namespace key without NaN or 0%", async () => {
    stubFetch(() => jsonResponse({ view: { period: { key: "2026-12" } }, lines: [] }));
    const { container } = renderWithQuery(<BudgetGoals />);

    expect(await screen.findByText("budgetGoals.empty")).toBeInTheDocument();
    expect(screen.getByText("budgetGoals.title")).toBeInTheDocument();
    expect(screen.getByText("budgetGoals.description")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\bNaN\b|0%/);
  });

  it("has no serious or critical axe violations in the empty state", async () => {
    stubFetch(() => jsonResponse({ view: { period: { key: "2026-12" } }, lines: [] }));
    const { container } = renderWithQuery(<BudgetGoals />);
    await screen.findByText("budgetGoals.empty");

    await expectNoSeriousA11yViolations(container);
  });
});
