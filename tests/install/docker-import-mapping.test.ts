import { describe, expect, it } from "vitest";
import fs from "node:fs";

describe("the Docker imports folder is the folder the app scans", () => {
  it("maps ./imports to /data/import", () => {
    const compose = fs.readFileSync("docker-compose.yml", "utf8");
    expect(compose).toMatch(/\.\/imports:\/data\/import/);
  });

  it("defaultImportDir() is <data dir>/import", () => {
    const source = fs.readFileSync("src/server/lib/folder-import.ts", "utf8");
    expect(source).toContain('path.join(dataDir(), "import")');
  });
});
