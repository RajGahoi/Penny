import type { CategoryWithData } from "@/lib/types";

/**
 * A complete CategoryWithData row. Tests override only the fields the assertion depends on, so a
 * new required field in the type breaks this one place instead of every test file.
 */
export function makeCategory(
  overrides: Partial<CategoryWithData> & Pick<CategoryWithData, "categoryId">,
): CategoryWithData {
  return {
    parentId: null,
    parentName: null,
    isParent: false,
    budgetSource: "own",
    categoryName: `Category ${overrides.categoryId}`,
    categoryColor: "#81B482",
    categoryIcon: "circle-dot",
    budgetMode: "budgeted",
    spent: 100,
    transactionCount: 2,
    topMerchant: "Shop",
    budget: 400,
    isAutoBudget: false,
    vsLastMonth: null,
    remaining: 300,
    perDayRemaining: 10,
    percentSpent: 25,
    status: "on-track",
    needsReviewCount: 0,
    vsTypical: null,
    ...overrides,
  };
}
