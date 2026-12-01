import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { accountantPackage } from "@/server/business/vat";
import { israelToday, monthKey } from "@/server/lib/date-utils";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function rangeOf(url: URL): { from: string; to: string } {
  const today = israelToday();
  const from = ISO.test(url.searchParams.get("from") ?? "")
    ? url.searchParams.get("from")!
    : `${monthKey(today, -11)}-01`;
  const to = ISO.test(url.searchParams.get("to") ?? "") ? url.searchParams.get("to")! : today;
  return { from, to };
}

/** GET /api/business/export?format=accountant — rows, VAT summary, reserve and document manifest. */
export const GET = handle("business/export", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const url = new URL(request.url);
  const { from, to } = rangeOf(url);
  if (from > to) return NextResponse.json({ error: "from must be before to" }, { status: 400 });
  const pkg = accountantPackage(workspaceId, from, to);
  if (url.searchParams.get("format") === "json") return NextResponse.json(pkg);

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
    ["period from", pkg.vat.from],
    ["period to", pkg.vat.to],
    ["rate", pkg.vat.rate],
    ["rate year", pkg.vat.source.year],
    ["checked at", pkg.vat.source.checkedAt],
    ["output net", pkg.vat.output.net],
    ["output VAT", pkg.vat.output.vat],
    ["input net", pkg.vat.input.net],
    ["input VAT", pkg.vat.input.vat],
    ["payable", pkg.vat.payable],
    ["carry forward", pkg.vat.carryForward],
    ["tax reserve", pkg.reserve],
    [],
    ["Document manifest"],
    ["id", "name", "kind", "status", "created at"],
    ...pkg.documents.map((doc) => [doc.id, doc.name, doc.kind, doc.status, doc.createdAt]),
    [],
    [pkg.note],
  ];
  return new Response(`\uFEFF${toCsv(rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="penny-accountant-${from}-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
