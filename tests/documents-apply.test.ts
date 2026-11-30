import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DocumentExtraction } from "@/lib/documents";
import { parsePensionReport } from "@/lib/pension-report";

let db: typeof import("@/server/db");
let repo: typeof import("@/server/documents/repository");
let apply: typeof import("@/server/documents/apply");
let accounts: typeof import("@/server/db/queries/accounts");
let accountId = 0;

const inbox = async (kind: DocumentExtraction["kind"], extraction: DocumentExtraction) => {
  const created = repo.createInbox(1, {
    originalName: `${kind}.csv`,
    mime: "text/csv",
    buffer: Buffer.from(`kind-${kind}-${Math.random()}`),
    kind,
  });
  repo.saveExtraction(1, created.document.id, {
    status: "needs_review",
    kind,
    confidence: extraction.confidence,
    extraction,
  });
  return created.document.id;
};

const base = (kind: DocumentExtraction["kind"]): DocumentExtraction => ({
  kind,
  confidence: 0.9,
  evidence: [],
  fields: {},
  warnings: [],
  needsConsent: false,
  usedAI: false,
  manual: false,
});

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-apply-"));
  db = await import("@/server/db");
  const dbModule = await import("@/server/db");
  const { runMigrations } = await import("@/server/db/migrate");
  runMigrations(dbModule.getDb());
  repo = await import("@/server/documents/repository");
  apply = await import("@/server/documents/apply");
  accounts = await import("@/server/db/queries/accounts");
  accountId = accounts.createAccountResult(1, {
    provider: "file",
    label: "Bank",
    number: "123",
    kind: "bank",
  }).account.id;
});

describe("document apply", () => {
  it("imports a statement, is idempotent and can undo", async () => {
    const extraction: DocumentExtraction = {
      ...base("statement"),
      transactions: [
        { date: "2026-11-01", description: "Shop", amount: 10, kind: "expense", confidence: 0.9 },
      ],
    };
    const id = await inbox("statement", extraction);
    const first = apply.approveInbox(1, id, { accountId });
    expect(first.created.added).toBe(1);
    const again = apply.approveInbox(1, id, { accountId });
    expect(again.created.added).toBe(1);
    expect(repo.getInboxDetail(1, id)?.status).toBe("approved");
    apply.undoInbox(1, id);
    expect(repo.getInboxDetail(1, id)?.status).toBe("needs_review");
    expect(
      db.getDb().prepare("SELECT COUNT(*) AS n FROM transactions WHERE workspace_id = 1").get(),
    ).toMatchObject({ n: 0 });
  });

  it("refuses missing, rejected and empty proposals", () => {
    expect(() => apply.approveInbox(1, 99999)).toThrow();
    const empty = repo.createInbox(1, {
      originalName: "empty.csv",
      mime: "text/csv",
      buffer: Buffer.from("empty-" + Math.random()),
      kind: "statement",
    });
    expect(() => apply.approveInbox(1, empty.document.id)).toThrow();
    expect(repo.markInboxRejected(1, empty.document.id)).toBe(true);
    expect(() => apply.approveInbox(1, empty.document.id)).toThrow();
  });

  it("asks for an account when a statement could belong to more than one", async () => {
    accounts.createAccountResult(1, {
      provider: "file",
      label: "Second",
      number: "456",
      kind: "bank",
    });
    const statement = await inbox("statement", {
      ...base("statement"),
      transactions: [
        { date: "2026-11-01", description: "Shop", amount: 10, kind: "expense", confidence: 0.9 },
      ],
    });
    expect(() => apply.approveInbox(1, statement)).toThrow();
  });

  it("creates an expense for an unmatched receipt", async () => {
    const extraction: DocumentExtraction = {
      ...base("receipt"),
      receipt: { merchant: "Cafe", date: "2026-11-02", amount: 22, transactionId: null },
    };
    const id = await inbox("receipt", extraction);
    const result = apply.approveInbox(1, id);
    expect(result.created.createdTransaction).toBe(true);
    expect(Number(result.created.transactionId)).toBeGreaterThan(0);
  });

  it("saves an insurance policy", async () => {
    const extraction: DocumentExtraction = {
      ...base("insurance_policy"),
      insurancePolicy: { name: "Life", kind: "life", monthlyPremium: 80 },
    };
    const id = await inbox("insurance_policy", extraction);
    const result = apply.approveInbox(1, id);
    expect(Number(result.created.policyId)).toBeGreaterThan(0);
  });

  it("imports a pension report", async () => {
    const parsed = parsePensionReport(
      JSON.parse(fs.readFileSync("public/pension-report.example.json", "utf8")),
    );
    if (typeof parsed === "string") throw new Error(parsed);
    const id = await inbox("pension_report", { ...base("pension_report"), pension: parsed });
    const result = apply.approveInbox(1, id);
    expect(Number(result.created.products)).toBeGreaterThan(0);
  });

  it("checks a tax form against the year pack", async () => {
    const extraction: DocumentExtraction = {
      ...base("tax_form"),
      taxForm: { year: 2026, form: "106", grossIncome: 100000 },
    };
    const id = await inbox("tax_form", extraction);
    const result = apply.approveInbox(1, id);
    expect(result.created.taxPack).toMatchObject({ year: 2026 });
    expect(String(result.created.note)).toContain("nothing was filed");
  });
});
