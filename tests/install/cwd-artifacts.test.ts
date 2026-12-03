import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

function walk(dir: string, suffixes: string[], out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, suffixes, out);
    else if (suffixes.some((suffix) => entry.name.endsWith(suffix))) out.push(full);
  }
  return out;
}

const runScripts = [...walk("scripts", [".sh", ".bat"]), "install-docker.sh"];

describe("run scripts cannot leave a $null file in the working directory", () => {
  it("never uses PowerShell's $null in a bash or cmd script", () => {
    for (const file of runScripts) {
      const text = fs.readFileSync(file, "utf8");
      // In cmd a `*>` redirect to $null is a literal file name; in bash the same token is not a
      // device. Either way the run must use /dev/null or a PowerShell-only file.
      expect(text, `${file} uses $null outside PowerShell`).not.toContain("$null");
    }
  });

  it("bash and cmd wrappers send their output to a real device or discard it", () => {
    for (const file of runScripts.filter((f) => f.endsWith(".sh"))) {
      const text = fs.readFileSync(file, "utf8");
      expect(text, `${file} has an unredirected 2>`).not.toMatch(/2>\s*$/m);
    }
  });

  it("PowerShell $null redirection stays inside a file run by powershell -File", () => {
    // In PowerShell `*> $null` discards. The same text inside cmd creates a file named `$null`,
    // so only .ps1 files may contain it and every .bat wrapper must use -File.
    for (const file of runScripts.filter((f) => f.endsWith(".bat"))) {
      const text = fs.readFileSync(file, "utf8");
      expect(text, `${file} must not embed PowerShell redirection`).not.toContain("$null");
      expect(text, `${file} must start the .ps1 with -File`).toMatch(/-File/i);
    }
  });
});
