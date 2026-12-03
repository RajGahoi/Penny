import { describe, it, expect } from "vitest";
import en from "../src/i18n/messages/en.json";
import he from "../src/i18n/messages/he.json";

function keys(o: unknown, prefix = ""): string[] {
  if (o === null || typeof o !== "object") return [prefix];
  return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
    keys(v, prefix ? `${prefix}.${k}` : k),
  );
}

function leaves(o: unknown, prefix = ""): [string, unknown][] {
  if (o === null || typeof o !== "object") return [[prefix, o]];
  return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
    leaves(v, prefix ? `${prefix}.${k}` : k),
  );
}

/** Collects top-level ICU / interpolation `{placeholder}` names (ignores nested plural branch text). */
function placeholders(text: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (ch === "}" && depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) {
        const name = text.slice(start, i).split(",")[0]?.trim();
        if (name) names.add(name);
        start = -1;
      }
    }
  }
  return [...names].sort();
}

describe("i18n", () => {
  it("en and he have identical key sets", () => {
    const e = new Set(keys(en));
    const h = new Set(keys(he));
    expect([...e].filter((k) => !h.has(k))).toEqual([]);
    expect([...h].filter((k) => !e.has(k))).toEqual([]);
  });
  it("has keys for the insights and rules pages", () => {
    expect(keys(en)).toContain("insights.title");
    expect(keys(en)).toContain("rules.title");
    expect(keys(he)).toContain("nav.insights");
  });
  it("en and he have matching {placeholder} sets on every key", () => {
    const enLeaves = leaves(en);
    const heMap = new Map(leaves(he));
    const mismatches = enLeaves
      .map(([k, v]) => {
        const ePh = typeof v === "string" ? placeholders(v) : [];
        const hVal = heMap.get(k);
        const hPh = typeof hVal === "string" ? placeholders(hVal) : [];
        return JSON.stringify(ePh) === JSON.stringify(hPh) ? null : { key: k, en: ePh, he: hPh };
      })
      .filter(Boolean);
    expect(mismatches).toEqual([]);
    expect(placeholders("Hello {count} {count, plural, one {item} other {items}}")).toEqual([
      "count",
    ]);
    expect(placeholders("Hello {name}")).not.toEqual(placeholders("Hello {name} ({count})"));
  });
  it("has no empty or whitespace-only leaf values in en or he", () => {
    for (const [locale, messages] of [
      ["en", en],
      ["he", he],
    ] as const) {
      const empty = leaves(messages)
        .filter(([, v]) => typeof v !== "string" || v.trim().length === 0)
        .map(([k]) => `${locale}:${k}`);
      expect(empty).toEqual([]);
    }
  });
});
