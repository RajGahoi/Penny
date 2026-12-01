import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// L1/L6: small pure modules on security-relevant paths: category filter expansion, insurance
// form validation, remote-access configuration and the legacy HTML export retention.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-misc-"));

const filters = await import("@/lib/transaction-filters");
const insuranceInput = await import("@/server/lib/insurance-input");
const remote = await import("@/server/remote-access/config");
const legacy = await import("@/server/lib/legacy-export");
const encryption = await import("@/server/lib/encryption");

type Category = import("@/lib/types").Category;

function cat(id: number, parentId: number | null = null): Category {
  return {
    id,
    parentId,
    name: `C${id}`,
    key: null,
    color: "#111111",
    icon: "circle-dot",
    kind: "expense",
    budgetMode: "budgeted",
    description: null,
    needType: "want",
    costType: "variable",
  };
}

describe("category filters", () => {
  const all: Category[] = [cat(1), cat(2, 1), cat(3, 2), cat(4), cat(5, 4)];

  it("expands a parent to its leaves and keeps a leaf itself", () => {
    expect(filters.getCategoryDescendantIds(1, all)).toEqual([3]);
    expect(filters.getCategoryDescendantIds(4, all)).toEqual([5]);
    expect(filters.getCategoryDescendantIds(9, all)).toEqual([9]);
  });

  it("checks, toggles and expands a multi selection", () => {
    expect(filters.isCategoryFilterChecked(1, [3], all)).toBe(true);
    expect(filters.isCategoryFilterChecked(1, [2], all)).toBe(false);

    expect(filters.toggleCategoryFilterSelection([], 1, all)).toEqual([3]);
    expect(filters.toggleCategoryFilterSelection([3], 1, all)).toEqual([]);
    expect(filters.expandCategoryFilterIds([], all)).toBeUndefined();
    expect(filters.expandCategoryFilterIds([1, 4], all)!.sort()).toEqual([3, 5]);
  });

  it("formats the filter label", () => {
    expect(filters.formatMultiFilterDisplay([], "all", (n) => `${n} cats`)).toBe("all");
    expect(filters.formatMultiFilterDisplay(["Food"], "all", (n) => `${n} cats`)).toBe("Food");
    expect(filters.formatMultiFilterDisplay(["a", "b"], "all", (n) => `${n} cats`)).toBe("2 cats");
  });
});

describe("insurance input", () => {
  const valid = {
    name: "Home",
    kind: "home",
    monthlyPremium: 120,
    renewalMonth: "2026-01",
    startDate: "2025-01-01",
    endDate: "2026-01-01",
    coverage: 1_000_000,
    deductible: 0,
  };

  it("accepts a clean policy and rejects each bad field", () => {
    expect(insuranceInput.parsePolicyInput(valid)).toMatchObject({
      name: "Home",
      monthlyPremium: 120,
    });
    expect(insuranceInput.parsePolicyInput({ ...valid, name: " " })).toBe("a policy needs a name");
    expect(insuranceInput.parsePolicyInput({ ...valid, kind: "nope" })).toBe("unknown policy kind");
    expect(insuranceInput.parsePolicyInput({ ...valid, monthlyPremium: -1 })).toContain("monthly");
    expect(insuranceInput.parsePolicyInput({ ...valid, renewalMonth: "2026-13" })).toContain(
      "renewal",
    );
    expect(insuranceInput.parsePolicyInput({ ...valid, startDate: "01/01/2026" })).toContain(
      "start",
    );
    expect(insuranceInput.parsePolicyInput({ ...valid, endDate: "bad" })).toContain("end");
    expect(
      insuranceInput.parsePolicyInput({ ...valid, startDate: "2026-02-01", endDate: "2026-01-01" }),
    ).toContain("before");
    expect(insuranceInput.parsePolicyInput({ ...valid, coverage: -1 })).toContain("coverage");
    expect(insuranceInput.parsePolicyInput({ ...valid, deductible: -1 })).toContain("deductible");
    expect(insuranceInput.parsePolicyInput({ ...valid, id: 1.5 })).toBe("invalid id");
  });

  it("accepts only the documented document kinds", () => {
    for (const kind of ["policy", "appendix", "renewal", "claim", "other"]) {
      expect(insuranceInput.parseDocumentKind(kind)).toBe(kind);
    }
    expect(insuranceInput.parseDocumentKind("nope")).toBeNull();
    expect(insuranceInput.parseDocumentKind(null)).toBeNull();
  });
});

describe("remote access config", () => {
  it("starts off, refuses remote access without the app lock, and warns on a local host", () => {
    expect(remote.getRemoteAccess()).toMatchObject({ mode: "off", source: "default" });
    const lockError = (() => {
      try {
        remote.setRemoteAccess({ mode: "quick", host: "penny.example.com" });
      } catch (error) {
        return error as InstanceType<typeof remote.RemoteAccessError>;
      }
      return null;
    })();
    expect(lockError).toMatchObject({ code: "lock_required", status: 409 });

    fs.writeFileSync(encryption.lockFilePath(), "{}");
    expect(() => remote.setRemoteAccess({ mode: "quick" })).toThrow();
    expect(() => remote.setRemoteAccess({ mode: "quick", host: "192.168.1.5" })).toThrow();
    expect(remote.isRemoteHost("192.168.1.5:3000", "192.168.1.5")).toBe(true);
  });

  it("stores a named configuration with Cloudflare Access and clears it", () => {
    expect(() => remote.setRemoteAccess({ mode: "named", host: "penny.example.com" })).toThrow();

    const status = remote.setRemoteAccess({
      mode: "named",
      host: "penny.example.com",
      teamDomain: "team.cloudflareaccess.com",
      aud: "aud-1",
    });
    expect(status).toMatchObject({ mode: "named", host: "penny.example.com", source: "file" });
    expect(remote.getRemoteAccess()).toMatchObject({ mode: "named", source: "file" });
    expect(remote.isRemoteHost("penny.example.com:443", "penny.example.com")).toBe(true);
    expect(remote.isRemoteHost("other.example.com", "penny.example.com")).toBe(false);
    expect(remote.isRemoteHost(null, "penny.example.com")).toBe(false);

    expect(remote.disableRemoteAccess()).toMatchObject({ mode: "off" });
  });

  it("lets the environment override the file", () => {
    process.env.PENNY_REMOTE_ACCESS = "quick";
    process.env.PENNY_REMOTE_HOST = "env.example.com";
    try {
      expect(remote.getRemoteAccess()).toMatchObject({ mode: "quick", source: "env" });
      expect(remote.remoteAccessStatus().accessConfigured).toBe(false);
    } finally {
      delete process.env.PENNY_REMOTE_ACCESS;
      delete process.env.PENNY_REMOTE_HOST;
    }
  });
});

describe("legacy HTML export", () => {
  it("validates an absolute folder and rejects a relative or NUL one", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-legacy-"));
    expect(legacy.validateDir(dir)).toBe(path.resolve(dir));
    expect(() => legacy.validateDir("relative")).toThrow("notAbsolute");
    expect(() => legacy.validateDir(`${dir}\0x`)).toThrow("notAbsolute");
    expect(legacy.legacyFileName(new Date(2026, 0, 2))).toBe("legacy-2026-01-02.html");
  });

  it("writes dated files and keeps only the newest N of its own pattern", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-legacy-"));
    for (let day = 1; day <= 4; day++) {
      legacy.writeLegacyFile(dir, `<p>${day}</p>`, new Date(2026, 0, day), 2);
    }
    fs.writeFileSync(path.join(dir, "notes.txt"), "keep me");

    const files = fs.readdirSync(dir).sort();
    expect(files).toContain("notes.txt");
    expect(files.filter((name) => name.startsWith("legacy-"))).toHaveLength(2);
  });
});
