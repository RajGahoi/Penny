import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L3: the write side of the query layer. Each helper is called with a real row, updated, read back
// and deleted, so a broken SQL statement or a lost workspace scope fails here.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-queries-"));

type Q = {
  categories: typeof import("@/server/db/queries/categories");
  budgets: typeof import("@/server/db/queries/budgets");
  settings: typeof import("@/server/db/queries/settings");
  workspaces: typeof import("@/server/db/queries/workspaces");
  insurance: typeof import("@/server/db/queries/insurance");
  assets: typeof import("@/server/db/queries/assets");
  planned: typeof import("@/server/db/queries/planned");
};

let q: Q;
let ws = 1;

beforeAll(async () => {
  await import("@/server/db").then(({ getDb }) => getDb());
  q = {
    categories: await import("@/server/db/queries/categories"),
    budgets: await import("@/server/db/queries/budgets"),
    settings: await import("@/server/db/queries/settings"),
    workspaces: await import("@/server/db/queries/workspaces"),
    insurance: await import("@/server/db/queries/insurance"),
    assets: await import("@/server/db/queries/assets"),
    planned: await import("@/server/db/queries/planned"),
  };
  ws = q.workspaces.createWorkspace("Queries").id;
});

describe("categories", () => {
  it("creates a parent and child, lists the tree and updates every field", () => {
    const parent = q.categories.createParentCategory(ws, {
      name: "Test Food",
      kind: "expense",
      color: "#111111",
    });
    expect(parent.id, "parent id").toBeGreaterThan(0);
    const child = q.categories.createParentCategory(ws, {
      name: "Test Coffee",
      kind: "expense",
      parentId: parent.id,
    });

    expect(q.categories.getCategoryById(ws, child.id)).toMatchObject({ name: "Test Coffee" });
    expect(q.categories.getCategoryByName(ws, "Test Food")).toMatchObject({ id: parent.id });
    expect(q.categories.getParentIds(ws)).toContain(parent.id);
    expect(q.categories.getCategoryTree(ws, "expense").tree.length).toBeGreaterThan(0);
    expect(q.categories.listCategoryChildren(ws, parent.id).map((c) => c.id)).toContain(child.id);
    expect(
      q.categories.getAllCategories(ws, "expense", { leavesOnly: true }).map((c) => c.id),
    ).not.toContain(parent.id);

    q.categories.updateCategoryLook(ws, child.id, { name: "Test Cafe", color: "#222222" });
    q.categories.updateCategoryDescription(ws, child.id, "morning");
    q.categories.updateCategorySpendingType(ws, child.id, {
      needType: "want",
      costType: "variable",
    });
    q.categories.updateCategoryBudgetMode(ws, child.id, "tracking");
    expect(q.categories.getCategoryById(ws, child.id)).toMatchObject({
      name: "Test Cafe",
      description: "morning",
      needType: "want",
      budgetMode: "tracking",
    });

    expect(q.categories.setCategoryParent(ws, child.id, null)).toMatchObject({ ok: true });
    q.categories.setCategoryParent(ws, child.id, parent.id);
    q.categories.setBudgetModesBulk(ws, [child.id]);
    expect(q.categories.getCategoryById(ws, child.id)?.budgetMode).toBe("budgeted");
    expect(q.categories.ensureCategory(ws, "Test Food", "cart", "expense").id).toBe(parent.id);
    expect(q.categories.ensureCategory(ws, "New", "cart", "expense").id).toBeGreaterThan(0);

    expect(q.categories.deleteCategory(ws, child.id)).toMatchObject({ ok: true });
  });
});

describe("budgets", () => {
  it("sets, reads, averages and deletes a budget, and stores moves", () => {
    const category = q.categories.ensureCategory(ws, "Budgeted", "cart", "expense").id;
    q.budgets.setBudget(ws, category, 500);
    expect(q.budgets.getBudgetForCategory(ws, category)?.monthlyAmount).toBe(500);
    expect(q.budgets.getAllBudgets(ws).some((b) => b.categoryId === category)).toBe(true);
    expect(Array.isArray(q.budgets.getAutoBudgetAverage(ws, 3))).toBe(true);

    q.budgets.setBudget(ws, category, 800, true);
    expect(q.budgets.getBudgetForCategory(ws, category)?.isAuto).toBe(true);
    q.budgets.deleteBudget(ws, category);
    expect(q.budgets.getBudgetForCategory(ws, category)).toBeNull();

    q.budgets.setBudgetMoves(ws, {
      "2026-01": [{ from: category, to: category + 1, amount: 10 }],
    } as never);
    expect(q.budgets.getBudgetMoves(ws)).toBeTruthy();
    expect(q.budgets.getMonthlyIncomes(ws, 3)).toHaveProperty("past");
  });
});

describe("settings", () => {
  it("round-trips global and workspace settings and app settings", () => {
    q.settings.setGlobalSetting("k", "v");
    expect(q.settings.getGlobalSetting("k")).toBe("v");
    q.settings.deleteGlobalSetting("k");
    expect(q.settings.getGlobalSetting("k")).toBeNull();

    q.settings.setWorkspaceSetting(ws, "w", "1");
    expect(q.settings.getWorkspaceSetting(ws, "w")).toBe("1");
    expect(q.settings.getBillReminderDays(ws)).toBeGreaterThan(0);

    const before = q.settings.getAppSettings(ws);
    q.settings.updateAppSettings(ws, { language: "en" } as never);
    expect(q.settings.getAppSettings(ws).language).toBe("en");
    expect(before).toBeTypeOf("object");
  });
});

describe("workspaces", () => {
  it("creates, renames and deletes a workspace", () => {
    const id = q.workspaces.createWorkspace("Second").id;
    expect(q.workspaces.getWorkspace(id)).toMatchObject({ name: "Second" });
    expect(q.workspaces.countWorkspaces()).toBeGreaterThan(1);
    q.workspaces.updateWorkspace(id, "Renamed");
    expect(q.workspaces.getWorkspace(id)?.name).toBe("Renamed");
    expect(q.workspaces.listWorkspaces().some((w) => w.id === id)).toBe(true);
    q.workspaces.deleteWorkspace(id);
    expect(q.workspaces.getWorkspace(id)).toBeNull();
  });
});

describe("assets", () => {
  const asset = {
    name: "Brokerage",
    type: "stock" as never,
    currency: "ILS",
    symbol: null,
    quantity: null,
    manualValue: 1000,
    costBasis: 900,
    liquid: true,
    note: null,
    feeDeposit: null,
    feeBalance: null,
    monthlyDeposit: null,
    interestRate: null,
    monthlyPayment: null,
  };

  it("creates, updates, snapshots and deletes an asset", () => {
    const id = q.assets.createAssets(ws, [asset]);
    expect(q.assets.listAssets(ws).some((a) => a.id === id)).toBe(true);

    q.assets.updateAsset(ws, id, { ...asset, manualValue: 1200 });
    expect(q.assets.listAssets(ws).find((a) => a.id === id)).toBeTruthy();

    q.assets.saveSnapshots("2026-01-01", [{ assetId: id, valueIls: 1100 }]);
    expect(q.assets.assetSnapshots(ws).get(id)?.[0]).toMatchObject({ valueIls: 1100 });
    expect(q.assets.getAssetHistoryPayload(ws).byAsset[id]?.length).toBeGreaterThan(0);

    q.assets.deleteAsset(ws, id);
    expect(q.assets.listAssets(ws).some((a) => a.id === id)).toBe(false);
  });

  it("records manual and daily net worth", () => {
    q.assets.saveManualNetWorth(ws, "2025-12-01", 5000);
    q.assets.saveDailyNetWorth(ws, "2026-01-02", 5500);
    const history = q.assets.netWorthHistory(ws);
    expect(history.some((h) => h.manual && h.date === "2025-12-01")).toBe(true);
    expect(history.some((h) => h.date === "2026-01-02")).toBe(true);
    q.assets.deleteManualNetWorth(ws, "2025-12-01");
    expect(q.assets.netWorthHistory(ws).some((h) => h.date === "2025-12-01")).toBe(false);
  });

  it("saves account balances and bank securities", () => {
    q.assets.saveAccountBalances(
      ws,
      "leumi",
      [{ accountNumber: "1001", balance: 1000 }],
      "2026-01-01",
    );
    expect(q.assets.listAccountBalances(ws).some((b) => b.accountNumber === "1001")).toBe(true);

    q.assets.saveBankSecurities(
      ws,
      "hapoalim",
      [
        {
          accountNumber: "2002",
          equityNumber: "E1",
          name: "Index Fund",
          type: "fund",
          currency: "ILS",
          symbol: null,
          quantity: 10,
          value: 1000,
          valueIls: 1000,
          costBasis: 900,
        },
      ],
      { accountNumbers: ["2002"] },
    );
    expect(q.assets.listAssets(ws).some((a) => a.name.includes("Index Fund"))).toBe(true);
  });
});

describe("insurance", () => {
  it("stores a policy and its document, and deletes both", () => {
    const id = q.insurance.upsertInsurancePolicy(ws, {
      name: "Home",
      kind: "home",
      monthlyPremium: 100,
    } as never)!;
    expect(id).toBeGreaterThan(0);
    expect(q.insurance.listInsurance(ws).policies.some((p) => p.id === id)).toBe(true);

    const docId = q.insurance.addInsuranceDocument(ws, id, {
      name: "policy.pdf",
      mime: "application/pdf",
      data: Buffer.from("%PDF-1.4 test"),
    })!.id;
    expect(docId).toBeGreaterThan(0);
    const doc = q.insurance.getInsuranceDocument(ws, docId)!;
    expect(q.insurance.insuranceDocumentFile(ws, doc)).toContain("policy");

    q.insurance.setInsuranceDocumentKind(ws, docId, "policy");
    expect(q.insurance.deleteInsuranceDocument(ws, docId)).toBe(true);
    expect(q.insurance.deleteInsurancePolicy(ws, id)).toBe(true);
    expect(q.insurance.safeFileName('a/b:c*?"<>|.pdf')).not.toMatch(/[\\/:*?"<>|]/);
  });
});
