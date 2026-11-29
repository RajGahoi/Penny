import { parseCsv } from "./csv";
import { parsePensionReport, type PensionReport } from "./pension-report";

const REQUIRED = ["asOf", "totalSavings", "type", "name", "provider", "balance"] as const;

const numberOrBlank = (value: string | undefined): number | string | null => {
  const text = value?.trim() ?? "";
  return text === "" ? null : text;
};

/**
 * A spreadsheet-friendly version of the same report: one product per row, with the report
 * header repeated. Every row must carry the same asOf and totalSavings, so a partial paste
 * cannot silently pass the total check. Insurance rows are not part of this template.
 */
export function parsePensionReportCsv(text: string): PensionReport | string {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) return "CSV must have a header and at least one product row";
  const header = rows[0].map((cell) => cell.trim());
  const missing = REQUIRED.filter((column) => !header.includes(column));
  if (missing.length > 0) return `CSV is missing: ${missing.join(", ")}`;

  const column = (name: string) => header.indexOf(name);
  const cell = (row: string[], name: string) => {
    const index = column(name);
    return index >= 0 ? row[index] : undefined;
  };
  const body = rows.slice(1).filter((row) => row.some((value) => value.trim() !== ""));
  if (body.length === 0) return "CSV has no product rows";

  const asOf = cell(body[0], "asOf")?.trim() ?? "";
  const totalSavings = cell(body[0], "totalSavings")?.trim() ?? "";
  for (const [index, row] of body.entries()) {
    if ((cell(row, "asOf")?.trim() ?? "") !== asOf)
      return `row ${index + 2}: asOf must match the first row`;
    if ((cell(row, "totalSavings")?.trim() ?? "") !== totalSavings)
      return `row ${index + 2}: totalSavings must match the first row`;
  }

  const products = body.map((row) => ({
    type: cell(row, "type")?.trim().toLowerCase(),
    name: cell(row, "name"),
    provider: cell(row, "provider"),
    policyNumber: cell(row, "policyNumber"),
    balance: numberOrBlank(cell(row, "balance")),
    feeDeposit: numberOrBlank(cell(row, "feeDeposit")),
    feeBalance: numberOrBlank(cell(row, "feeBalance")),
    employer: cell(row, "employer"),
    status: cell(row, "status")?.trim() || undefined,
    joinDate: cell(row, "joinDate"),
    lastDeposit: cell(row, "lastDeposit"),
    regularDeposit: numberOrBlank(cell(row, "regularDeposit")),
    insuredSalary: numberOrBlank(cell(row, "insuredSalary")),
    expectedAnnuity: numberOrBlank(cell(row, "expectedAnnuity")),
    expectedAnnuityWithDeposits: numberOrBlank(cell(row, "expectedAnnuityWithDeposits")),
  }));

  return parsePensionReport({
    asOf,
    member: cell(body[0], "member")?.trim() ?? "",
    source: cell(body[0], "source")?.trim() ?? "CSV",
    summary: { totalSavings: numberOrBlank(totalSavings) },
    products,
    insurance: [],
  });
}
