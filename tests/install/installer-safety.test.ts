import { describe, expect, it } from "vitest";
import fs from "node:fs";

const read = (file: string) => fs.readFileSync(file, "utf8");

describe("install-docker destructive cleanup is guarded", () => {
  it("bash: the guard exists and runs before find -exec rm -rf", () => {
    const script = read("install-docker.sh");
    const guard = script.indexOf("guard_cleanup_dir()");
    const cleanup = script.indexOf('find "$DIR" -mindepth 1');
    expect(guard).toBeGreaterThan(-1);
    expect(cleanup).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(cleanup);
    expect(script.slice(0, cleanup)).toContain('guard_cleanup_dir "$DIR"');
  });

  it("bash: refuses roots, home and a non-Penny non-empty folder", () => {
    const script = read("install-docker.sh");
    expect(script).toMatch(/filesystem\/drive root/);
    expect(script).toMatch(/is your home directory/);
    expect(script).toMatch(/is the Penny development repository/);
    expect(script).toMatch(/does not look like a Penny install/);
    expect(script).toMatch(/\.penny-version/);
    expect(script).toMatch(/docker-compose\.yml/);
  });

  it("PowerShell: the guard exists and runs before Remove-Item -Recurse", () => {
    const script = read("install-docker.ps1");
    const guard = script.indexOf("function Assert-SafePennyDir");
    const cleanup = script.indexOf("Remove-Item -Recurse -Force");
    expect(guard).toBeGreaterThan(-1);
    expect(cleanup).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(cleanup);
    const before = script.slice(0, cleanup);
    expect(before).toContain("Assert-SafePennyDir $dir");
  });

  it("PowerShell: refuses roots, home and a non-Penny non-empty folder", () => {
    const script = read("install-docker.ps1");
    expect(script).toMatch(/filesystem\/drive root/);
    expect(script).toMatch(/is your home directory/);
    expect(script).toMatch(/is the Penny development repository/);
    expect(script).toMatch(/does not look like a Penny install/);
    expect(script).toMatch(/\.penny-version/);
    expect(script).toMatch(/docker-compose\.yml/);
  });
});
