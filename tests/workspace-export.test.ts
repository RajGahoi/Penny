import { beforeAll, describe, expect, it } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

let exportWorkspace: typeof import("@/server/export/workspace").exportWorkspace;

beforeAll(async () => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-export-"));
  ({ exportWorkspace } = await import("@/server/export/workspace"));
});

describe("exportWorkspace", () => {
  it("never includes credential, session or global-settings tables", () => {
    const out = exportWorkspace(1);
    expect(out.tables).not.toHaveProperty("bank_credentials");
    expect(out.tables).not.toHaveProperty("settings");
    expect(out.tables).not.toHaveProperty("user_sessions");
    expect(out.omitted.credentials).toBe(true);
  });

  it("exports the core workspace tables as arrays", () => {
    const out = exportWorkspace(1);
    expect(out.tables.transactions).toEqual([]);
    expect(out.tables.assets).toEqual([]);
    expect(out.tables.insurance_policies).toEqual([]);
    expect(out.tables.insight_state).toEqual([]);
  });
});
