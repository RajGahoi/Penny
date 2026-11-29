import { describe, expect, it } from "vitest";
import { parseAmount } from "@/lib/csv";
import { headerFingerprint, parseImportDate } from "@/lib/file-import";
import { isAllowedHost } from "@/lib/host-guard";
import { parseSyncError } from "@/lib/sync-errors";
import { normalizeOllamaUrl } from "@/lib/url-guard";

// L6 fuzz: the parsers below run on attacker-chosen text. A user can import a 25 MB statement or
// paste a long merchant name, so no regex on that path may backtrack catastrophically.

const BUDGET_MS = 2_000;
const LONG = "a".repeat(200_000);

function underBudget(label: string, fn: () => void) {
  const started = Date.now();
  fn();
  const elapsed = Date.now() - started;
  expect(elapsed, `${label} took ${elapsed}ms`).toBeLessThan(BUDGET_MS);
}

describe("regular expressions stay linear on adversarial input", () => {
  it("parseSyncError with a long stored message", () => {
    underBudget("parseSyncError", () => parseSyncError(`${LONG} (${LONG})`));
  });

  it("parseAmount with long digits, separators and signs", () => {
    underBudget("parseAmount digits", () => parseAmount("1".repeat(50_000)));
    underBudget("parseAmount separators", () => parseAmount("1,".repeat(50_000)));
    underBudget("parseAmount signs", () => parseAmount(`${"-".repeat(50_000)}1.2.3`));
  });

  it("headerFingerprint with a long header row", () => {
    underBudget("headerFingerprint", () =>
      headerFingerprint(Array.from({ length: 2_000 }, () => LONG)),
    );
  });

  it("parseImportDate with many separators", () => {
    underBudget("parseImportDate", () => parseImportDate("1/".repeat(20_000)));
  });

  it("isAllowedHost with a long dotted name", () => {
    underBudget("isAllowedHost", () => isAllowedHost(`${"a.".repeat(50_000)}com`));
  });

  it("normalizeOllamaUrl with a long URL", () => {
    underBudget("normalizeOllamaUrl", () =>
      normalizeOllamaUrl(`http://127.0.0.1/${"a/".repeat(50_000)}`),
    );
  });
});
