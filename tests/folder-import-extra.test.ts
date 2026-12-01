import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L1: the drop folder. A half-downloaded statement must wait for a stable second scan, a finished
// file must move without overwriting, and a subfolder name must map back to an account.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-folder-"));

let folder: typeof import("@/server/lib/folder-import");

beforeAll(async () => {
  await import("@/server/db").then(({ getDb }) => getDb());
  folder = await import("@/server/lib/folder-import");
});

describe("importable names", () => {
  it("accepts statements and refuses temp, partial and unknown files", () => {
    for (const name of ["a.csv", "a.XLSX", "a.xls"]) {
      expect(folder.isImportable(name), name).toBe(true);
    }
    for (const name of ["~$lock.xlsx", ".hidden.csv", "a.crdownload", "a.part", "a.tmp", "a.exe"]) {
      expect(folder.isImportable(name), name).toBe(false);
    }
  });
});

describe("pickStableFiles", () => {
  it("returns a file only on the second scan with the same size and mtime", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-pick-"));
    fs.writeFileSync(path.join(dir, "statement.csv"), "a,b\n1,2\n");
    fs.writeFileSync(path.join(dir, "empty.csv"), "");
    fs.writeFileSync(path.join(dir, "ignore.exe"), "x");

    const first = folder.pickStableFiles(dir, {});
    expect(first.ready).toEqual([]);
    expect(Object.keys(first.seen).sort()).toEqual(["empty.csv", "statement.csv"]);

    const second = folder.pickStableFiles(dir, first.seen);
    expect(second.ready).toEqual(["statement.csv"]);
  });

  it("does not return a file whose size changed between scans", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-pick-"));
    fs.writeFileSync(path.join(dir, "statement.csv"), "a,b\n1,2\n");
    const first = folder.pickStableFiles(dir, {});
    fs.appendFileSync(path.join(dir, "statement.csv"), "3,4\n");
    expect(folder.pickStableFiles(dir, first.seen).ready).toEqual([]);
  });
});

describe("moveInto", () => {
  it("moves into imported/ and never overwrites an existing name", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-move-"));
    fs.writeFileSync(path.join(dir, "a.csv"), "1");
    const first = folder.moveInto(dir, "a.csv", "imported");
    expect(fs.existsSync(first)).toBe(true);

    fs.writeFileSync(path.join(dir, "a.csv"), "2");
    const second = folder.moveInto(dir, "a.csv", "imported");
    expect(second).not.toBe(first);
    expect(path.basename(second)).toBe("a (2).csv");
    expect(fs.readFileSync(first, "utf8")).toBe("1");
    expect(fs.readFileSync(second, "utf8")).toBe("2");
  });

  it("writes the error note next to a failed file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-move-"));
    fs.writeFileSync(path.join(dir, "bad.csv"), "x");
    const dest = folder.moveInto(dir, "bad.csv", "failed", "could not parse");
    expect(fs.readFileSync(`${dest}.error.txt`, "utf8")).toBe("could not parse");
  });
});

describe("folder names", () => {
  it("builds a safe account folder and reads the account back", () => {
    const name = folder.folderNameFor({
      accountNumber: "1234",
      label: 'max: "main"',
      provider: "max",
    });
    expect(name).not.toMatch(/[<>:"/\\|?*]/);
    expect(folder.accountForFolder(name)).toBe("1234");
    expect(folder.accountForFolder("Pension Fund")).toBe("Pension Fund");
    expect(folder.accountForFolder("a (nested (x))").length).toBeLessThanOrEqual(40);
  });

  it("maps workspace folders by name or workspace-id and ignores other folders", () => {
    const workspaces = [
      { id: 1, name: "Home" },
      { id: 2, name: "Business" },
    ];
    expect(folder.workspaceForFolder("home", workspaces)).toBe(1);
    expect(folder.workspaceForFolder("workspace-2", workspaces)).toBe(2);
    expect(folder.workspaceForFolder("workspace-9", workspaces)).toBeNull();
    expect(folder.workspaceForFolder("leumi (123)", workspaces)).toBeUndefined();
  });
});

describe("config", () => {
  it("starts enabled on the data folder with a clamped interval", () => {
    const config = folder.getFolderImportConfig();
    expect(config.enabled).toBe(true);
    expect(config.dir).toContain("import");
    expect(config.minutes).toBe(5);
  });

  it("stores a validated folder, clamps minutes and resets at restore", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-config-"));
    const updated = folder.updateFolderImportConfig({ dir, minutes: 999, account: "  " });
    expect(updated.dir).toBe(path.resolve(dir));
    expect(updated.minutes).toBe(60);

    const reset = folder.resetFolderImportDir();
    expect(reset.dir).toContain("import");
  });

  it("survives an unreadable stored value", async () => {
    const { setGlobalSetting } = await import("@/server/db/queries/settings");
    setGlobalSetting("folder_import", "{not json");
    expect(folder.getFolderImportConfig().enabled).toBe(true);
  });
});
