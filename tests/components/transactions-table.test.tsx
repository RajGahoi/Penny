import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TransactionsTable } from "@/components/dashboard/transactions-table";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const baseProps = {
  transactions: [],
  total: 0,
  categories: [],
  integrations: [],
  loading: false,
  search: "",
  onSearchChange: vi.fn(),
  categoryFilter: [],
  onCategoryFilterChange: vi.fn(),
  accountFilter: [],
  onAccountFilterChange: vi.fn(),
  page: 1,
  onPageChange: vi.fn(),
  sortField: "date" as const,
  sortOrder: "desc" as const,
  onSortChange: vi.fn(),
};

describe("TransactionsTable", () => {
  it("explains an empty table instead of rendering nothing", async () => {
    stubFetch(() => jsonResponse([]));
    renderWithQuery(<TransactionsTable {...baseProps} />);

    expect(await screen.findByText("transactions.emptyNoData")).toBeInTheDocument();
  });

  it("explains an empty filtered table and sends search changes to the page", async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    stubFetch(() => jsonResponse([]));
    const { rerender } = renderWithQuery(
      <TransactionsTable {...baseProps} onSearchChange={onSearchChange} />,
    );

    await user.type(screen.getByLabelText("transactions.search"), "coffee");
    expect(onSearchChange).toHaveBeenCalled();

    rerender(<TransactionsTable {...baseProps} search="coffee" onSearchChange={onSearchChange} />);
    expect(await screen.findByText("transactions.emptyWithFilters")).toBeInTheDocument();
  });

  it("shows loading rows while a page is in flight", () => {
    stubFetch(() => jsonResponse([]));
    const { container } = renderWithQuery(<TransactionsTable {...baseProps} loading />);

    expect(container.querySelectorAll("[data-slot='skeleton']").length).toBeGreaterThan(0);
  });

  it("has no serious or critical axe violations", async () => {
    stubFetch(() => jsonResponse([]));
    const { container } = renderWithQuery(<TransactionsTable {...baseProps} />);
    await screen.findByText("transactions.emptyNoData");

    await expectNoSeriousA11yViolations(container);
  });
});
