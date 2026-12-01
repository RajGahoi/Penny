/**
 * SpreadsheetML 2003: an Excel-readable XML workbook without a zip dependency. Excel, LibreOffice
 * and Numbers open it directly; the extension is .xls because that is what the format predates.
 * Values are escaped and numbers stay numbers, so a phone number is not turned into a date.
 */
export type XlsCell = string | number | null | undefined;

const escapeXml = (value: XlsCell) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

function cell(value: XlsCell): string {
  if (typeof value === "number" && Number.isFinite(value))
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  return `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
}

export function toSpreadsheetXml(
  headers: string[],
  rows: XlsCell[][],
  sheetName = "Penny",
): string {
  const safeSheet = sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Penny";
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${escapeXml(safeSheet)}">
  <Table>
   <Row>${headers.map((header) => cell(header)).join("")}</Row>
   ${rows.map((row) => `<Row>${row.map(cell).join("")}</Row>`).join("\n   ")}
  </Table>
 </Worksheet>
</Workbook>`;
}
