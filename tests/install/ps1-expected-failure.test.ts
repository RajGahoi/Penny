import { describe, expect, it } from "vitest";
import fs from "node:fs";

const read = (file: string) => fs.readFileSync(file, "utf8");

describe("PowerShell Docker probes do not die on an expected miss", () => {
  it.each(["scripts/docker/start.ps1", "scripts/docker/update.ps1"])(
    "%s runs expected-failure probes with Continue",
    (file) => {
      const script = read(file);
      expect(script).toContain("function Invoke-Quiet");
      expect(script).toContain("function Invoke-QuietOutput");
      expect(script).toMatch(/Invoke-Quiet \{ docker version \}/);
      expect(script).toMatch(/Invoke-Quiet \{ docker volume inspect \$volume \}/);
      expect(script).toMatch(
        /Invoke-QuietOutput \{ docker inspect --format "\{\{\.State\.Health\.Status\}\}"/,
      );
      // A raw `docker volume inspect ... *> $null` still throws under ErrorActionPreference=Stop.
      expect(script).not.toMatch(/^\s*docker volume inspect \$volume \*> \$null/m);
    },
  );

  it("update.ps1 also probes the image and running state quietly", () => {
    const script = read("scripts/docker/update.ps1");
    expect(script).toMatch(/Invoke-Quiet \{ docker image inspect \$_ \}/);
    expect(script).toMatch(
      /Invoke-QuietOutput \{ docker inspect --format "\{\{\.State\.Running\}\}"/,
    );
  });
});
