import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NewCategoryDialog } from "@/components/settings/new-category-dialog";
import type { Category } from "@/lib/types";
import { expectNoSeriousA11yViolations, jsonResponse, renderWithQuery, stubFetch } from "./helpers";

const food: Category = {
  id: 1,
  parentId: null,
  name: "Food",
  key: "food",
  color: "#81B482",
  icon: "utensils-crossed",
  kind: "expense",
  budgetMode: "budgeted",
  description: null,
  needType: "need",
  costType: "variable",
};

const created: Category = { ...food, id: 9, name: "Coffee", key: null };

function categoriesFetch() {
  return stubFetch((input, init) => {
    if (init?.method === "POST") return jsonResponse(created, 201);
    if (String(input).includes("/api/categories")) return jsonResponse([food]);
    return jsonResponse({});
  });
}

describe("NewCategoryDialog", () => {
  it("renders nothing while closed", () => {
    categoriesFetch();
    renderWithQuery(<NewCategoryDialog open={false} onOpenChange={vi.fn()} kind="expense" />);
    expect(screen.queryByText("settings.categories.newCategoryTitle")).not.toBeInTheDocument();
  });

  it("flags a duplicate name and keeps submit disabled", async () => {
    const user = userEvent.setup();
    categoriesFetch();
    renderWithQuery(<NewCategoryDialog open onOpenChange={vi.fn()} kind="expense" />);

    const name = screen.getByLabelText("settings.categories.newGroupName");
    await user.type(name, "Food");

    expect(await screen.findByText("settings.categories.newCategoryDuplicate")).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "settings.categories.createButton" })).toBeDisabled();
  });

  it("creates a category, closes and reports the new row", async () => {
    const user = userEvent.setup();
    const fetch = categoriesFetch();
    const onCreated = vi.fn();
    const onOpenChange = vi.fn();
    renderWithQuery(
      <NewCategoryDialog open onOpenChange={onOpenChange} kind="expense" onCreated={onCreated} />,
    );

    await user.type(screen.getByLabelText("settings.categories.newGroupName"), "Coffee");
    await user.click(screen.getByRole("button", { name: "settings.categories.createButton" }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenCalledWith(
      "/api/categories",
      expect.objectContaining({ method: "POST" }),
    );
    const post = fetch.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      name: "Coffee",
      kind: "expense",
    });
  });

  it("submits with Enter from the name field", async () => {
    const user = userEvent.setup();
    const fetch = categoriesFetch();
    renderWithQuery(<NewCategoryDialog open onOpenChange={vi.fn()} kind="expense" />);

    await user.type(screen.getByLabelText("settings.categories.newGroupName"), "Coffee{enter}");

    await waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(true),
    );
  });

  it("cancels without saving", async () => {
    const user = userEvent.setup();
    const fetch = categoriesFetch();
    const onOpenChange = vi.fn();
    renderWithQuery(<NewCategoryDialog open onOpenChange={onOpenChange} kind="expense" />);

    await user.click(screen.getByRole("button", { name: "common.cancel" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("has no serious or critical axe violations", async () => {
    categoriesFetch();
    renderWithQuery(<NewCategoryDialog open onOpenChange={vi.fn()} kind="expense" />);
    await screen.findByText("settings.categories.newCategoryTitle");
    await expectNoSeriousA11yViolations(document.body);
  });
});
