import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readXlsx } from "@/lib/xlsx";
import { buildZip, fuzzOptions } from "./support";

// L1 fuzz: an .xlsx file is a zip from the internet. The reader must refuse malformed archives,
// lying directory sizes and absurd expansion without allocating the declared size.

const enc = new TextEncoder();
const SHEET = "xl/worksheets/sheet1.xml";
const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

describe("readXlsx", () => {
  it("rejects arbitrary bytes with a normal Error", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 512 }), async (bytes) => {
        try {
          const table = await readXlsx(bytes);
          expect(Array.isArray(table)).toBe(true);
        } catch (error) {
          expect(error).toBeInstanceOf(Error);
        }
      }),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 30) },
    );
  });

  it("refuses a central directory that claims gigabytes from a tiny entry", async () => {
    const bytes = buildZip([
      {
        name: SHEET,
        data: enc.encode("<worksheet><sheetData/></worksheet>"),
        method: 0,
        compressedSize: 1,
        uncompressedSize: 2 ** 31,
      },
    ]);

    await expect(readXlsx(bytes)).rejects.toThrow(/zipBomb|bad zip|not a zip/i);
  });

  it("refuses an entry that claims a compression method it does not use", async () => {
    const bytes = buildZip([
      {
        name: SHEET,
        // Method 8 (deflate) but stored bytes: the inflater must fail instead of returning junk.
        data: enc.encode("<worksheet><sheetData/></worksheet>"),
        method: 8,
      },
    ]);

    await expect(readXlsx(bytes)).rejects.toThrow();
  });

  it("accepts a tiny valid workbook through the same builder", async () => {
    const sheet = `<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>ok</t></is></c></row></sheetData></worksheet>`;
    const bytes = buildZip([
      {
        name: "[Content_Types].xml",
        data: enc.encode(`<Types><Default Extension="xml" ContentType="application/xml"/></Types>`),
      },
      { name: SHEET, data: enc.encode(sheet) },
    ]);

    expect(await readXlsx(bytes)).toEqual([["ok"]]);
    expect(MIME).toContain("spreadsheet");
  });
});
