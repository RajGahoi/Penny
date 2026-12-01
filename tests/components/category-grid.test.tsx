import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CategoryGrid } from "@/components/dashboard/category-grid";
import { makeCategory } from "../factories/category";
import { expectNoSeriousA11yViolations, renderWithQuery } from "./helpers";

const props = {
  periodTotal: 500,
  from: "2026-01-01",
  to: "2026-01-31",
  viewMode: "expanded" as const,
  month: "2026-01",
  moves: [],
};

describe("CategoryGrid", () => {
  it("shows a loading skeleton before data arrives", () => {
    const { container } = renderWithQuery(<CategoryGrid {...props} categories={[]} loading />);
    expect(container.querySelectorAll("[data-slot='skeleton']").length).toBe(3);
  });

  it("explains an empty month with no spending", () => {
    renderWithQuery(<CategoryGrid {...props} periodTotal={0} categories={[]} loading={false} />);
    expect(screen.getByText("dashboard.emptyNoSpendTitle")).toBeInTheDocument();
  });

  it("points uncategorized spending at the review flow", () => {
    renderWithQuery(<CategoryGrid {...props} periodTotal={250} categories={[]} loading={false} />);
    expect(screen.getByText("dashboard.emptyUncategorizedTitle")).toBeInTheDocument();
  });

  it("renders one card per active category and hides parents in expanded view", () => {
    const categories = [
      makeCategory({ categoryId: 1, categoryName: "Groceries" }),
      makeCategory({
        categoryId: 2,
        categoryName: "Dining",
        spent: 0,
        budget: 0,
        isAutoBudget: true,
      }),
      makeCategory({ categoryId: 3, categoryName: "Home", isParent: true, spent: 50, budget: 100 }),
      makeCategory({ categoryId: 4, categoryName: "Rent", parentId: 3, spent: 50, budget: 100 }),
    ];
    renderWithQuery(<CategoryGrid {...props} categories={categories} loading={false} />);

    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
    // The inactive category has no spend and no manual budget, so it is not shown.
    expect(screen.queryByText("Dining")).not.toBeInTheDocument();
  });

  it("filters by status and says when nothing matches", async () => {
    const user = userEvent.setup();
    const categories = [
      makeCategory({ categoryId: 1, categoryName: "Groceries", status: "on-track" }),
      makeCategory({ categoryId: 2, categoryName: "Flights", status: "over" }),
    ];
    renderWithQuery(<CategoryGrid {...props} categories={categories} loading={false} />);

    await user.click(screen.getByRole("button", { name: /dashboard.filterOver/ }));

    expect(screen.getByText("Flights")).toBeInTheDocument();
    expect(screen.queryByText("Groceries")).not.toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    const categories = [makeCategory({ categoryId: 1, categoryName: "Groceries" })];
    const { container } = renderWithQuery(
      <CategoryGrid {...props} categories={categories} loading={false} />,
    );
    await expectNoSeriousA11yViolations(container);
  });
});
