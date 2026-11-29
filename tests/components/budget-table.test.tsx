import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BudgetTable } from "@/components/dashboard/budget-table";
import { makeCategory } from "../factories/category";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const categories = [
  makeCategory({ categoryId: 1, categoryName: "Food", isParent: true, budget: 900, spent: 300 }),
  makeCategory({
    categoryId: 2,
    categoryName: "Groceries",
    parentId: 1,
    parentName: "Food",
    budget: 500,
    spent: 200,
  }),
  makeCategory({
    categoryId: 3,
    categoryName: "Coffee",
    parentId: 1,
    parentName: "Food",
    budget: 250,
    spent: 100,
  }),
];

describe("BudgetTable", () => {
  it("shows a group with its total and children", () => {
    renderWithQuery(<BudgetTable categories={categories} frame={0.5} />);

    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("Groceries")).toBeInTheDocument();
    expect(screen.getByText("Coffee")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /editAssigned/ }).length).toBeGreaterThan(0);
  });

  it("edits a budget in place with Enter and saves it", async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => jsonResponse({ success: true }));
    renderWithQuery(<BudgetTable categories={categories} frame={0.5} />);

    const cells = screen.getAllByRole("button", { name: /editAssigned/ });
    await user.click(cells[1]);
    const input = screen.getByRole("spinbutton");
    await user.clear(input);
    await user.type(input, "600{enter}");

    expect(fetch).toHaveBeenCalledWith("/api/budgets", expect.objectContaining({ method: "PUT" }));
    const body = JSON.parse(
      String((fetch.mock.calls[0][1] as RequestInit | undefined)?.body),
    ) as Record<string, unknown>;
    expect(body).toMatchObject({ amount: 600 });
  });

  it("cancels an edit with Escape and leaves the old amount", async () => {
    const user = userEvent.setup();
    const fetch = stubFetch(() => jsonResponse({ success: true }));
    renderWithQuery(<BudgetTable categories={categories} frame={0.5} />);

    await user.click(screen.getAllByRole("button", { name: /editAssigned/ })[1]);
    await user.type(screen.getByRole("spinbutton"), "999{Escape}");

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("collapses and opens a group", async () => {
    const user = userEvent.setup();
    renderWithQuery(<BudgetTable categories={categories} frame={0.5} />);

    const group = screen.getByRole("button", { name: /Food/ });
    await user.click(group);
    expect(screen.queryByText("Groceries")).not.toBeInTheDocument();

    await user.click(group);
    expect(screen.getByText("Groceries")).toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    const { container } = renderWithQuery(<BudgetTable categories={categories} frame={0.5} />);
    await expectNoSeriousA11yViolations(within(container).getByRole("table"));
  });
});
