import "server-only";

import { accountantPackage, businessDeadlines, estimateVat } from "../business/vat";
import { getBusinessProfile } from "../db/queries/business-profile";
import { getBusinessReport } from "../db/queries/business";
import { israelToday } from "../lib/date-utils";
import { toCsv } from "@/lib/csv";
import { botDate, botMoney, botLocale, esc, txt } from "./format";

export function vatMessage(workspaceId: number, hide: boolean): string {
  const locale = botLocale();
  const estimate = estimateVat(workspaceId);
  const money = (n: number) => botMoney(n, hide, locale);
  return [
    `<b>${txt(locale, "אומדן מע״מ", "VAT estimate")}</b>`,
    `${botDate(estimate.from, locale)} – ${botDate(estimate.to, locale)}`,
    `${txt(locale, "מע״מ עסקאות", "Output VAT")}: ${money(estimate.output.vat)}`,
    `${txt(locale, "מע״מ תשומות", "Input VAT")}: ${money(estimate.input.vat)}`,
    `${txt(locale, "לתשלום", "Payable")}: ${money(estimate.payable)}`,
    estimate.carryForward > 0
      ? `${txt(locale, "לקיזוז", "Carry forward")}: ${money(estimate.carryForward)}`
      : null,
    `<i>${txt(locale, "שיעור", "Rate")}: ${Math.round(estimate.rate * 100)}% · ${estimate.source.year} · ${esc(estimate.source.checkedAt)}</i>`,
    txt(locale, "זה אומדן, לא דיווח.", "This is an estimate, not a filing."),
  ]
    .filter(Boolean)
    .join("\n");
}

export function deadlinesMessage(workspaceId: number): string {
  const locale = botLocale();
  const deadlines = businessDeadlines(workspaceId, israelToday(), 120);
  if (!deadlines.length)
    return txt(
      locale,
      "אין מועדי מע״מ או מס ב-120 הימים הקרובים.",
      "No VAT or tax deadline in the next 120 days.",
    );
  return [
    `<b>${txt(locale, "מועדים", "Deadlines")}</b>`,
    ...deadlines.map(
      (deadline) =>
        `• ${botDate(deadline.date, locale)} · ${esc(deadline.label)} · ${deadline.year} · ${esc(deadline.source)}`,
    ),
  ].join("\n");
}

export function businessMonthMessage(workspaceId: number, hide: boolean): string {
  const locale = botLocale();
  const profile = getBusinessProfile(workspaceId);
  const today = israelToday();
  const from = `${today.slice(0, 7)}-01`;
  const report = getBusinessReport(workspaceId, from, today);
  const reserve = Math.round(report.net * (profile.taxReservePct / 100));
  return [
    `<b>${txt(locale, "החודש העסקי", "Business this month")}</b> · ${today.slice(0, 7)}`,
    `${txt(locale, "הכנסות", "Income")}: ${botMoney(report.income, hide, locale)}`,
    `${txt(locale, "הוצאות", "Expenses")}: ${botMoney(report.expenses, hide, locale)}`,
    `${txt(locale, "נטו", "Net")}: ${botMoney(report.net, hide, locale)}`,
    `${txt(locale, "רזרבה", "Reserve")}: ${botMoney(reserve, hide, locale)}`,
  ].join("\n");
}

export function accountantFile(workspaceId: number): { buffer: Buffer; filename: string } {
  const today = israelToday();
  const from = `${today.slice(0, 7)}-01`;
  const pkg = accountantPackage(workspaceId, from, today);
  const rows: (string | number | null)[][] = [
    ["Business rows"],
    ["date", "description", "account", "category", "kind", "charged", "business", "pct"],
    ...pkg.report.rows.map((row) => [
      row.date,
      row.description,
      row.account,
      row.category,
      row.kind,
      row.charged,
      row.business,
      row.pct,
    ]),
    [],
    ["VAT summary"],
    ["from", pkg.vat.from],
    ["to", pkg.vat.to],
    ["rate", pkg.vat.rate],
    ["year", pkg.vat.source.year],
    ["checkedAt", pkg.vat.source.checkedAt],
    ["outputVat", pkg.vat.output.vat],
    ["inputVat", pkg.vat.input.vat],
    ["payable", pkg.vat.payable],
    ["reserve", pkg.reserve],
    [],
    ["Document manifest"],
    ["id", "name", "kind", "status", "createdAt"],
    ...pkg.documents.map((doc) => [doc.id, doc.name, doc.kind, doc.status, doc.createdAt]),
    [],
    [pkg.note],
  ];
  return {
    buffer: Buffer.from(`\uFEFF${toCsv(rows)}`, "utf8"),
    filename: `penny-accountant-${from}-${today}.csv`,
  };
}
