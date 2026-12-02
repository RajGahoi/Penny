import { webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";

// L1/L4 contract: every wrapper in src/lib/api.ts must build a request and parse a response. The
// table below calls each export once, so a renamed path, a missing method or a thrown parse is
// caught here instead of in the browser.
const any = (value: unknown = {}) => value as never;
const str = (value = "x") => value as never;

function response(body: unknown = { ok: true }, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const fetchMock = vi.fn(async () => response());
vi.stubGlobal("fetch", fetchMock);

const file = new File(["data"], "statement.csv", { type: "text/csv" });

const invocations: Record<string, () => unknown> = {
  listProfiles: () => api.listProfiles(),
  saveProfile: () => api.saveProfile(null, "Name"),
  deleteProfile: () => api.deleteProfile(1),
  listWorkspaces: () => api.listWorkspaces(),
  createWorkspace: () => api.createWorkspace("Home"),
  renameWorkspace: () => api.renameWorkspace(1, "Home"),
  deleteWorkspace: () => api.deleteWorkspace(1),
  saveOnboardingStep: () => api.saveOnboardingStep("welcome"),
  saveBankCredentials: () => api.saveBankCredentials("leumi", { username: "u" }),
  updateIntegrationSettings: () =>
    api.updateIntegrationSettings(1, { requiresManualTwoFactor: true }),
  submitSyncOtp: () => api.submitSyncOtp(1, "1234"),
  testBankConnection: () => api.testBankConnection("leumi"),
  importWiseStatement: () => api.importWiseStatement(1, file),
  saveAIConfig: () => api.saveAIConfig({ provider: any("ollama") }),
  getAIKeyStatus: () => api.getAIKeyStatus(),
  getSettings: () => api.getSettings(),
  updateSettings: () => api.updateSettings({}),
  getTransactionsSummary: () =>
    api.getTransactionsSummary({ from: "2026-01-01", to: "2026-01-31" }),
  getTransactions: () => api.getTransactions({ from: "2026-01-01", to: "2026-01-31" }),
  setTransactionKind: () => api.setTransactionKind(1, str("normal")),
  approveTransactionCategory: () => api.approveTransactionCategory(1),
  setTransactionExcluded: () => api.setTransactionExcluded(1, true),
  getPayback: () => api.getPayback(1),
  linkPayback: () => api.linkPayback(1, 2),
  unlinkPayback: () => api.unlinkPayback(1),
  listExcludedMerchants: () => api.listExcludedMerchants(),
  deleteExcludedMerchantRule: () => api.deleteExcludedMerchantRule(1),
  getSummary: () => api.getSummary({ from: "2026-01-01", to: "2026-01-31" }),
  getOverview: () => api.getOverview("month", 0),
  getBalanceForecast: () => api.getBalanceForecast(),
  setCardBankLink: () => api.setCardBankLink("1234", "leumi"),
  getCashAhead: () => api.getCashAhead(),
  getSuggestions: () => api.getSuggestions(),
  dismissSuggestion: () => api.dismissSuggestion("key"),
  getPlan: () => api.getPlan(),
  savePlan: () => api.savePlan(any({})),
  savePlanItem: () => api.savePlanItem("goal", {}),
  deletePlanItem: () => api.deletePlanItem("goal", 1),
  getFi: () => api.getFi(),
  getMarkets: () => api.getMarkets(),
  getMarketWatchlist: () => api.getMarketWatchlist(),
  addMarketSymbol: () => api.addMarketSymbol("AAPL"),
  removeMarketSymbol: () => api.removeMarketSymbol("AAPL"),
  getInsurance: () => api.getInsurance(),
  saveInsurancePolicy: () => api.saveInsurancePolicy({}),
  deleteInsurancePolicy: () => api.deleteInsurancePolicy(1),
  uploadInsuranceDocument: () => api.uploadInsuranceDocument(1, file, "policy"),
  setInsuranceDocumentKind: () => api.setInsuranceDocumentKind(1, "policy"),
  deleteInsuranceDocument: () => api.deleteInsuranceDocument(1),
  fetchInsuranceDocument: () => api.fetchInsuranceDocument(1),
  getReceipts: () => api.getReceipts(1),
  uploadReceipt: () => api.uploadReceipt(1, file),
  deleteReceipt: () => api.deleteReceipt(1),
  fetchReceipt: () => api.fetchReceipt(1),
  extractDocumentRows: () => api.extractDocumentRows(file),
  extractTextRows: () => api.extractTextRows("text"),
  getTrades: () => api.getTrades(1),
  addTrade: () => api.addTrade(1, any({})),
  deleteTrade: () => api.deleteTrade(1),
  getPlanned: () => api.getPlanned(),
  savePlannedItem: () => api.savePlannedItem({}),
  deletePlannedItem: () => api.deletePlannedItem(1),
  setPlannedItemStatus: () => api.setPlannedItemStatus(1, "planned"),
  plannedAction: () => api.plannedAction("match", { itemId: 1, txnId: 2 }),
  getPivot: () => api.getPivot(6),
  getAssets: () => api.getAssets(),
  getAssetHistory: () => api.getAssetHistory(),
  createAssets: () => api.createAssets([any({})]),
  updateAsset: () => api.updateAsset(1, any({})),
  deleteAsset: () => api.deleteAsset(1),
  getHome: () => api.getHome("shared", "2026-01"),
  getNotifications: () => api.getNotifications(),
  getActivity: () => api.getActivity(),
  getCategories: () => api.getCategories(),
  updateTransactionCategory: () => api.updateTransactionCategory(1, 2),
  getCategoryDetail: () => api.getCategoryDetail(1, { from: "2026-01-01", to: "2026-01-31" }),
  getBudgets: () => api.getBudgets(),
  getFlowMatches: () => api.getFlowMatches(),
  cancelFlowMatch: () => api.cancelFlowMatch(1),
  getBudgetPeriod: () => api.getBudgetPeriod("2026-01"),
  setBudgetRollover: () => api.setBudgetRollover(1, any("none")),
  updateBudget: () => api.updateBudget(1, 100),
  updateCategoryBudgetMode: () => api.updateCategoryBudgetMode(1, str("budgeted")),
  updateCategoryDescription: () => api.updateCategoryDescription(1, "x"),
  updateCategoryLook: () => api.updateCategoryLook(1, { name: "x" }),
  setCategoryParent: () => api.setCategoryParent(1, null),
  updateCategorySpendingType: () => api.updateCategorySpendingType(1, { needType: any("need") }),
  createCategory: () => api.createCategory({ name: "x", kind: str("expense") }),
  setBudgetModesBulk: () => api.setBudgetModesBulk([1, 2]),
  listIntegrations: () => api.listIntegrations(),
  deleteAllTransactions: () => api.deleteAllTransactions(),
  deleteIntegration: () => api.deleteIntegration(1),
  getIntegrationCredentials: () => api.getIntegrationCredentials(1),
  deleteCategory: () => api.deleteCategory(1),
  previewCategorize: () => api.previewCategorize(),
  applyCategorize: () => api.applyCategorize({ assignments: [], approvedNewCategoryNames: [] }),
  listOllamaModels: () => api.listOllamaModels(),
  getInsights: () => api.getInsights(),
  listRules: () => api.listRules(),
  createRule: () => api.createRule(any({})),
  deleteRule: () => api.deleteRule(1),
  searchFunds: () => api.searchFunds("gemel", "x"),
  getBudgetSuggestions: () => api.getBudgetSuggestions(),
  getReviewInbox: () => api.getReviewInbox(),
  unapproveTransaction: () => api.unapproveTransaction(1),
  previewRule: () => api.previewRule(any({})),
  createRuleWithPast: () => api.createRuleWithPast(any({}), true),
  getPeriodic: () => api.getPeriodic(),
  savePeriodic: () => api.savePeriodic({}),
  dismissPeriodicSuggestion: () => api.dismissPeriodicSuggestion("k"),
  deletePeriodic: () => api.deletePeriodic(1),
  listPension: () => api.listPension(),
  getPensionCredentials: () => api.getPensionCredentials(1),
  pensionAction: () => api.pensionAction({ action: "sync" }),
  deletePension: () => api.deletePension(1, true),
  listPensionReports: () => api.listPensionReports(),
  importPensionReport: () => api.importPensionReport({}),
  getCashflowHealth: () => api.getCashflowHealth(),
  getResilience: () => api.getResilience(),
  getRecap: () => api.getRecap({ month: "2026-01" }),
  setTransactionTags: () => api.setTransactionTags(1, ["x"]),
  renameTag: () => api.renameTag("a", "b"),
  deleteTag: () => api.deleteTag("a"),
  getCurrencies: () => api.getCurrencies(),
  getMerchants: () => api.getMerchants(),
  setTransactionOwner: () => api.setTransactionOwner(1, "owner"),
  getTagReport: () => api.getTagReport("x"),
  getOwners: () => api.getOwners("2026-01-01", "2026-01-31"),
  setAccountOwner: () => api.setAccountOwner("123", "owner"),
  getBusinessReport: () => api.getBusinessReport("2026-01-01", "2026-01-31"),
  getCashWallet: () => api.getCashWallet(),
  logCashExpense: () => api.logCashExpense(10, "coffee"),
  deleteCashExpense: () => api.deleteCashExpense(1),
  importStatement: () => api.importStatement("123", []),
  listStatementImports: () => api.listStatementImports(),
  undoStatementImport: () => api.undoStatementImport("batch"),
  importSheet: () => api.importSheet([]),
  undoSheetImport: () => api.undoSheetImport(1),
  suggestSheetCategories: () => api.suggestSheetCategories([]),
  getLegacyNotes: () => api.getLegacyNotes(),
  saveLegacyNotes: () => api.saveLegacyNotes(any({})),
  getFolderImport: () => api.getFolderImport(),
  updateFolderImport: () => api.updateFolderImport({ action: "scan" }),
  getLegacyExport: () => api.getLegacyExport(),
  updateLegacyExport: () => api.updateLegacyExport({ enabled: false }),
  postLegacyExport: () => api.postLegacyExport({ action: "open" }),
  askQuestion: () => api.askQuestion("why?"),
  getLifeProgress: () => api.getLifeProgress(),
  saveLifeProgress: () => api.saveLifeProgress({}),
  getSettle: () => api.getSettle(),
  setSplitRule: () => api.setSplitRule("x", any({})),
  addSettlement: () => api.addSettlement("x", "2026-01-01", 10),
  undoSettlement: () => api.undoSettlement(1),
  getChildReport: () => api.getChildReport("x", "2026-01"),
  getWellbeing: () => api.getWellbeing(),
  saveWellbeing: () => api.saveWellbeing([1]),
  getBudgetMoves: () => api.getBudgetMoves("2026-01"),
  addBudgetMove: () => api.addBudgetMove("2026-01", any({})),
  undoBudgetMove: () => api.undoBudgetMove("2026-01", 0),
  getIncomeSmoothing: () => api.getIncomeSmoothing(),
  getOverdraft: () => api.getOverdraft(),
  editTransactions: () => api.editTransactions({ ids: [1] }),
  getControl: () => api.getControl("2026-01"),
  controlAction: () => api.controlAction({ action: "x" }),
  getPreference: () => api.getPreference("k", 1),
  putPreference: () => api.putPreference("k", "v", 1, 1),
  getAccess: () => api.getAccess(),
  accessAction: () => api.accessAction({ action: "x" }),
  getInstalledAgents: () => api.getInstalledAgents(),
  createManualTransaction: () => api.createManualTransaction(any({})),
  updateTransactionFields: () => api.updateTransactionFields(1, any({})),
  deleteManualTransaction: () => api.deleteManualTransaction(1),
  getShares: () => api.getShares(1),
  addShare: () => api.addShare(1, "x", 10),
  setShareSettled: () => api.setShareSettled(1, true),
  settleSharePerson: () => api.settleSharePerson("x"),
  deleteShare: () => api.deleteShare(1),
  getCreditScores: () => api.getCreditScores(),
  addCreditScore: () => api.addCreditScore({ date: "2026-01-01", score: 700, bureau: "x" }),
  deleteCreditScore: () => api.deleteCreditScore(1),
  getSavingsDone: () => api.getSavingsDone(),
  setSavingDone: () => api.setSavingDone("k", 100, true),
  getSpendChange: () => api.getSpendChange("month"),
  getAutoBackup: () => api.getAutoBackup(),
  updateAutoBackup: () => api.updateAutoBackup({ enabled: true }),
  autoBackupAction: () => api.autoBackupAction("run"),
  getReconcile: () => api.getReconcile(30),
  reconcileAction: () => api.reconcileAction({ action: "dismiss", ids: [1] }),
  getGenericPatterns: () => api.getGenericPatterns(),
  setGenericPattern: () => api.setGenericPattern("x", true),
  listManualRecurring: () => api.listManualRecurring(),
  createManualRecurringItem: () => api.createManualRecurringItem(any({})),
  updateManualRecurring: () => api.updateManualRecurring(1, any({})),
  deleteManualRecurring: () => api.deleteManualRecurring(1),
  getManualRecurringCandidates: () => api.getManualRecurringCandidates(1),
};

describe("API client wrappers", () => {
  for (const [name, invoke] of Object.entries(invocations)) {
    it(`${name} builds a request and resolves`, async () => {
      fetchMock.mockClear();
      await Promise.resolve(invoke());
      expect(fetchMock, name).toHaveBeenCalledTimes(1);
    });
  }
});

describe("fetchJSON", () => {
  it("parses JSON, allows an empty 204 and adds an idempotency key on a mutation", async () => {
    fetchMock.mockClear();
    await api.fetchJSON("/api/x", { method: "POST", body: "{}" });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get("idempotency-key")).toMatch(/[0-9a-f-]{36}/);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.fetchJSON("/api/x", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("sends an idempotency key when randomUUID is unavailable (LAN phone over HTTP)", async () => {
    const original = globalThis.crypto;
    vi.stubGlobal("crypto", {
      getRandomValues: (array: Uint8Array): Uint8Array => {
        const bytes = new Uint8Array(array.length);
        webcrypto.getRandomValues(bytes);
        array.set(bytes);
        return array;
      },
    });
    try {
      fetchMock.mockClear();
      await api.fetchJSON("/api/x", { method: "POST", body: "{}" });
      const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(new Headers(init.headers).get("idempotency-key")).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    } finally {
      vi.stubGlobal("crypto", original);
    }
  });

  it("maps a network failure to an ApiError with status network", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(api.fetchJSON("/api/x")).rejects.toMatchObject({
      name: "ApiError",
      status: "network",
    });
  });

  it("keeps the server code and details on a 4xx", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "nope", code: "duplicateName" }), { status: 409 }),
    );
    await expect(api.fetchJSON("/api/x")).rejects.toMatchObject({
      status: 409,
      code: "duplicateName",
    });
  });

  it("reports bad JSON as an ApiError instead of a SyntaxError", async () => {
    fetchMock.mockResolvedValueOnce(new Response("not json", { status: 200 }));
    await expect(api.fetchJSON("/api/x")).rejects.toMatchObject({ status: 200 });
  });

  it("imports a Wise statement and keeps the server code on a failed upload", async () => {
    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce(
      response({ format: "history", rows: 1, skipped: 0, added: 1, updated: 0, duplicates: 0 }),
    );
    await expect(api.importWiseStatement(1, file)).resolves.toMatchObject({ added: 1 });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ code: "sync-running" }), { status: 409 }),
    );
    await expect(api.importWiseStatement(1, file)).rejects.toMatchObject({
      status: 409,
      message: "sync-running",
    });

    fetchMock.mockResolvedValueOnce(new Response("not json", { status: 502 }));
    await expect(api.importWiseStatement(1, file)).rejects.toMatchObject({ status: 502 });

    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(api.importWiseStatement(1, file)).rejects.toMatchObject({
      status: "network",
    });
  });

  it("words known and unknown failures in both languages", () => {
    expect(api.friendlyError("network", "", "en")).toContain("Can't reach");
    expect(api.friendlyError(500, "", "he")).toContain("משהו");
    expect(api.friendlyError(418, "teapot", "en")).toContain("Some details");
    expect(api.friendlyError(400, JSON.stringify({ code: "disk_full" }), "en")).toContain("disk");
  });
});
