import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ReviewInbox } from "@/components/transactions/review-inbox";
import type { TransactionWithCategory } from "@/lib/types";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const row = {
  id: 7,
  accountNumber: "1001",
  date: "2026-01-05",
  processedDate: "2026-01-05",
  originalAmount: -42,
  originalCurrency: "ILS",
  chargedAmount: -42,
  chargedCurrency: "ILS",
  description: "Coffee",
  memo: null,
  type: "normal",
  status: "completed",
  identifier: null,
  installmentNumber: null,
  installmentTotal: null,
  categoryId: 2,
  categorySource: "ai",
  aiConfidence: 0.6,
  provider: "leumi",
  credentialId: null,
  accountLabel: "Checking",
  syncRunId: 1,
  kind: "expense",
  businessSharePct: 0,
  needsReview: true,
  createdAt: "2026-01-05T00:00:00.000Z",
  updatedAt: "2026-01-05T00:00:00.000Z",
  categoryName: "Restaurants",
  categoryColor: "#fff",
  isExcluded: false,
} satisfies TransactionWithCategory;

function reviewFetch(rows: TransactionWithCategory[]) {
  return stubFetch((input, init) => {
    const url = String(input);
    if (url.startsWith("/api/categories")) {
      return jsonResponse([
        { id: 2, parentId: null, name: "Restaurants", color: "#fff", kind: "expense" },
      ]);
    }
    if (url.includes("needsReview=1"))
      return jsonResponse({ transactions: rows, total: rows.length });
    if (init?.method === "PATCH") return jsonResponse({ success: true });
    return jsonResponse({ success: true });
  });
}

describe("ReviewInbox", () => {
  it("celebrates an empty inbox instead of rendering a blank card", async () => {
    reviewFetch([]);
    renderWithQuery(<ReviewInbox />);

    expect(await screen.findByText("review.allDone")).toBeInTheDocument();
    expect(screen.getByText("review.allDoneHint")).toBeInTheDocument();
  });

  it("shows the row and approves it from the row action", async () => {
    const user = userEvent.setup();
    const fetch = reviewFetch([row]);
    renderWithQuery(<ReviewInbox />);

    expect(await screen.findByText("Coffee")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "review.approve" }));

    expect(fetch).toHaveBeenCalledWith(
      "/api/transactions/7",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("has no serious or critical axe violations", async () => {
    reviewFetch([row]);
    const { container } = renderWithQuery(<ReviewInbox />);
    await screen.findByText("Coffee");

    await expectNoSeriousA11yViolations(container);
  });
});
