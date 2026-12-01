import { describe, expect, it } from "vitest";
import { toSpreadsheetXml } from "@/lib/xls";

describe("SpreadsheetML export", () => {
  it("writes numbers as numbers and escapes text", () => {
    const xml = toSpreadsheetXml(["date", "amount", "note"], [["2026-05-01", -12.5, "A & B <x>"]]);
    expect(xml).toContain('ss:Type="String">date');
    expect(xml).toContain('ss:Type="Number">-12.5');
    expect(xml).toContain("A &amp; B &lt;x&gt;");
    expect(xml).toContain('ss:Name="Penny"');
  });

  it("cleans an invalid sheet name and keeps null as empty", () => {
    const xml = toSpreadsheetXml(["a"], [[null]], "bad/name:with*chars");
    expect(xml).toContain('ss:Name="bad name with chars"');
    expect(xml).toContain('ss:Type="String"></Data>');
  });
});
