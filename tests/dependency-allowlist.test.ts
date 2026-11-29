import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const script = path.resolve("scripts/verify-dependencies.mjs");
const run = (root: string) => {
  try {
    return {
      status: 0,
      output: execFileSync(process.execPath, [script, "--root", root], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string; stderr?: string };
    return { status: failed.status ?? 1, output: `${failed.stdout ?? ""}${failed.stderr ?? ""}` };
  }
};

function fixture(
  overrides: {
    packageSpec?: string;
    version?: string;
    integrity?: string;
    installScript?: boolean;
  } = {},
) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "penny-deps-"));
  const spec = overrides.packageSpec ?? "6.13.0";
  const version = overrides.version ?? "6.13.0";
  const integrity = overrides.integrity ?? "sha512-reviewed==";
  fs.mkdirSync(path.join(root, "security"));
  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ dependencies: { "israeli-bank-scrapers": spec } }),
  );
  fs.writeFileSync(
    path.join(root, "package-lock.json"),
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        "": { dependencies: { "israeli-bank-scrapers": spec } },
        "node_modules/israeli-bank-scrapers": {
          version,
          resolved:
            "https://registry.npmjs.org/israeli-bank-scrapers/-/israeli-bank-scrapers-6.13.0.tgz",
          integrity,
          license: "MIT",
          ...(overrides.installScript ? { hasInstallScript: true } : {}),
        },
      },
    }),
  );
  fs.writeFileSync(
    path.join(root, "security", "dependency-allowlist.json"),
    JSON.stringify({
      version: 1,
      packages: {
        "israeli-bank-scrapers": {
          version: "6.13.0",
          resolved:
            "https://registry.npmjs.org/israeli-bank-scrapers/-/israeli-bank-scrapers-6.13.0.tgz",
          integrity: "sha512-reviewed==",
          license: "MIT",
        },
      },
    }),
  );
  return root;
}

describe("dependency allowlist", () => {
  it("passes on the checked-in lockfile", () => {
    const result = run(process.cwd());
    expect(result.status).toBe(0);
    expect(result.output).toContain("dependency allowlist ok");
  });

  it("fails when the lockfile integrity changes", () => {
    const result = run(fixture({ integrity: "sha512-tampered==" }));
    expect(result.status).toBe(1);
    expect(result.output).toContain("integrity changed");
  });

  it("fails when package.json uses a range for an allowlisted package", () => {
    const result = run(fixture({ packageSpec: "^6.13.0" }));
    expect(result.status).toBe(1);
    expect(result.output).toContain("package.json uses");
  });

  it("fails when a package adds an install script without an exception", () => {
    const result = run(fixture({ installScript: true }));
    expect(result.status).toBe(1);
    expect(result.output).toContain("install script");
  });
});
