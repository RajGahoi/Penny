import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const state = vi.hoisted(() => ({ root: "", source: "" }));

vi.mock("@/server/lib/folder-import", () => ({
  getFolderImportConfig: () => ({ dir: state.root }),
}));
vi.mock("@/server/db/queries/imports", () => ({
  getPendingFile: () => ({
    id: 1,
    workspaceId: 1,
    path: state.source,
    fileName: "../../escape.csv",
    size: 1,
    mtimeMs: 0,
    detectedFormat: "csv",
    reasonCode: null,
    status: "pending",
    createdAt: "",
    updatedAt: "",
  }),
  setPendingStatus: () => {},
}));
vi.mock("@/server/lib/import/parse", () => ({ parseImportFile: vi.fn() }));

import { ignorePending } from "@/server/lib/import/pending";

beforeEach(() => {
  state.root = fs.mkdtempSync(path.join(os.tmpdir(), "penny-pending-"));
  state.source = path.join(state.root, "inside.csv");
  fs.writeFileSync(state.source, "date,amount\n");
});

describe("ignorePending", () => {
  it("moves the file into ignored/ even when the stored name tries to escape", async () => {
    await ignorePending(1, 1);
    expect(fs.existsSync(path.join(state.root, "ignored", "escape.csv"))).toBe(true);
    expect(fs.existsSync(state.source)).toBe(false);
    expect(fs.existsSync(path.join(state.root, "..", "escape.csv"))).toBe(false);
  });
});
