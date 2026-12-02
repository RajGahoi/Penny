import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertNodeVersion,
  assertSupportedPlatform,
  main,
  resolveDashboardUrl,
  windowsHostsHasPennyLocalhost,
} from "../../scripts/setup.mjs";

describe("setup: preflight before any change", () => {
  it("accepts the three supported service platforms", () => {
    for (const platform of ["darwin", "win32", "linux"] as const) {
      expect(assertSupportedPlatform(platform)).toBe(platform);
    }
  });

  it("refuses an unsupported platform", () => {
    expect(() => assertSupportedPlatform("aix" as never)).toThrow(/unsupported platform: aix/);
    expect(() => assertSupportedPlatform("freebsd" as never)).toThrow(/unsupported platform/);
  });

  it("requires Node 22 or newer with a readable message", () => {
    expect(assertNodeVersion("22.0.0")).toBe("22.0.0");
    expect(assertNodeVersion("23.4.1")).toBe("23.4.1");
    expect(() => assertNodeVersion("20.19.0")).toThrow(/Node\.js 22 or newer is required/);
    expect(() => assertNodeVersion("not-a-version")).toThrow(/Node\.js 22 or newer/);
  });

  it("uses the friendly host on macOS/Linux and only with the hosts entry on Windows", () => {
    expect(resolveDashboardUrl("linux", false)).toBe("http://penny.localhost:41234");
    expect(resolveDashboardUrl("darwin", false)).toBe("http://penny.localhost:41234");
    expect(resolveDashboardUrl("win32", true)).toBe("http://penny.localhost:41234");
    expect(resolveDashboardUrl("win32", false)).toBe("http://127.0.0.1:41234");
  });

  it("detects the managed hosts line and ignores comments", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "penny-setup-hosts-"));
    const file = path.join(dir, "hosts");
    fs.writeFileSync(file, "# 127.0.0.1 penny.localhost\n");
    expect(windowsHostsHasPennyLocalhost(file)).toBe(false);
    fs.writeFileSync(file, "127.0.0.1\tpenny.localhost\n");
    expect(windowsHostsHasPennyLocalhost(file)).toBe(true);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("exports main without running it on import", () => {
    expect(typeof main).toBe("function");
  });
});
