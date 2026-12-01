import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeStatementText, parseAmount, parseCsv, toCsv } from "@/lib/csv";
import { readStatementTable } from "@/lib/file-import";
import { toOfx } from "@/lib/ofx";
import { fuzzOptions } from "./support";

// L1 fuzz: statement parsing is the widest untrusted boundary. A statement is arbitrary bytes from
// a stranger's download folder, so every parser must answer or throw a normal Error and never hang,
// return undefined cells, or let markup through.

const BIDI = "\u202E\u202C\u200F\u200E\u2066\u2069";

describe("parseCsv", () => {
  it("never throws and never returns a non-string cell for arbitrary text", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), (text) => {
        const table = parseCsv(text);
        expect(Array.isArray(table)).toBe(true);
        for (const row of table) for (const cell of row) expect(typeof cell).toBe("string");
      }),
      fuzzOptions,
    );
  });

  it("round-trips arbitrary cells through toCsv", () => {
    // Rows are non-empty and hold at least one non-empty cell: an empty sheet has no canonical
    // CSV spelling, so it is not a round-trip property.
    const cell = fc
      .string({ minLength: 1, maxLength: 40 })
      // parseCsv trims unquoted edge whitespace; a cell that keeps leading or trailing spaces is
      // outside the canonical form toCsv writes.
      // toCsv neutralises spreadsheet formulas on purpose, so a cell that starts with one is not
      // expected to round-trip byte for byte.
      // A bare ; | or tab changes the sniffed delimiter, and a formula prefix is neutralised, so
      // neither has an exact round-trip.
      .filter((s) => s !== "" && s.trim() === s && !/^[=+\-@\t\r]/.test(s) && !/[;|\t]/.test(s));
    fc.assert(
      fc.property(
        fc.array(fc.array(cell, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 5 }),
        (rows) => {
          expect(parseCsv(toCsv(rows))).toEqual(rows);
        },
      ),
      fuzzOptions,
    );
  });

  it("keeps BiDi controls as data instead of dropping the row", () => {
    const text = `date,description,amount\n2026-01-01,"Shop ${BIDI} evil",-10\n`;
    const table = parseCsv(text);
    expect(table[1][1]).toContain(BIDI);
  });

  it("handles a single very long field without quadratic behaviour", () => {
    const started = Date.now();
    const table = parseCsv(`${"a".repeat(200_000)},b`);
    expect(table[0]).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("parseAmount", () => {
  it("returns null or a finite number for any text", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 60 }), (text) => {
        const value = parseAmount(text);
        expect(value === null || Number.isFinite(value)).toBe(true);
      }),
      fuzzOptions,
    );
  });
});

describe("decodeStatementText", () => {
  it("decodes arbitrary bytes without throwing", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 300 }), (bytes) => {
        expect(typeof decodeStatementText(bytes)).toBe("string");
      }),
      fuzzOptions,
    );
  });
});

describe("readStatementTable", () => {
  it("returns a table or throws a normal Error for arbitrary bytes", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 128 }), async (bytes) => {
        try {
          const table = await readStatementTable(bytes, "statement.csv");
          expect(Array.isArray(table)).toBe(true);
        } catch (error) {
          expect(error).toBeInstanceOf(Error);
        }
      }),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 25) },
    );
  });
});

describe("toOfx", () => {
  it("escapes markup from merchant names and memos", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), fc.string({ maxLength: 40 }), (name, memo) => {
        const out = toOfx(
          [
            {
              number: "123",
              kind: "bank",
              currency: "ILS",
              txns: [{ id: 1, date: "2026-01-01", amount: -12.34, name, memo }],
            },
          ],
          "2026-01-31",
        );
        expect(out).not.toContain("<script");
        expect(out).not.toContain("</STMTTRN><script");
        expect(out.startsWith("<?xml")).toBe(true);
        expect(out.endsWith("</OFX>\n")).toBe(true);
      }),
      fuzzOptions,
    );
  });
});
