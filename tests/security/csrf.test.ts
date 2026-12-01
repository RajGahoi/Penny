import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";

// L6 security: same-origin enforcement for every state-changing API call. The app runs on
// loopback, so any tab the person visits can POST to it; Origin, Referer and Sec-Fetch-Site are
// the line between a first-party action and a hostile page.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-csrf-"));
process.env.PENNY_DEMO = "0";

let proxy: typeof import("@/proxy").proxy;

beforeAll(async () => {
  // No users in this data folder: access is off and the CSRF gate is what answers.
  await import("@/server/db").then(({ getDb }) => getDb());
  proxy = (await import("@/proxy")).proxy;
});

function call(pathname: string, method: string, headers: Record<string, string> = {}): Response {
  return proxy(
    new NextRequest(`http://127.0.0.1${pathname}`, {
      method,
      headers: { host: "127.0.0.1", ...headers },
    }),
  );
}

describe("CSRF: mutating requests need a first-party origin", () => {
  it("allows a same-origin write and blocks a missing origin/referer", async () => {
    const allowed = await call("/api/budgets", "POST", { origin: "http://127.0.0.1" });
    expect(allowed.status).not.toBe(403);

    const missing = await call("/api/budgets", "POST");
    expect(missing.status).toBe(403);
    expect(await missing.text()).toContain("missing origin/referer");
  });

  it("blocks a cross-origin write, a null origin and a cross-origin referer", async () => {
    const cases: Record<string, string>[] = [
      { origin: "https://evil.example" },
      { origin: "null" },
      { origin: "http://127.0.0.1.evil.example" },
      { referer: "https://evil.example/page" },
    ];
    for (const headers of cases) {
      const res = await call("/api/budgets", "POST", headers);
      expect(res.status, JSON.stringify(headers)).toBe(403);
    }
  });

  it("accepts a same-origin Referer when Origin is absent", async () => {
    const res = await call("/api/budgets", "POST", {
      referer: "http://127.0.0.1/transactions",
    });
    expect(res.status).not.toBe(403);
  });

  it("blocks every API read that a browser marks as cross-site", async () => {
    for (const site of ["cross-site", "same-site"]) {
      const res = await call("/api/home", "GET", { "sec-fetch-site": site });
      expect(res.status, site).toBe(403);
    }
    const sameOrigin = await call("/api/home", "GET", {
      "sec-fetch-site": "same-origin",
    });
    expect(sameOrigin.status).not.toBe(403);
  });

  it("treats the Ollama model lookup as a write because it fetches a URL", async () => {
    const res = await call("/api/ai/ollama/models", "GET");
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("missing origin/referer");
  });

  it("allows a plain read without an origin", async () => {
    const res = await call("/api/home", "GET");
    expect(res.status).not.toBe(403);
  });

  it("applies the same gate to DELETE and PATCH", async () => {
    for (const method of ["DELETE", "PATCH", "PUT"]) {
      expect((await call("/api/planned/1", method)).status, method).toBe(403);
      expect(
        (await call("/api/planned/1", method, { origin: "http://127.0.0.1" })).status,
        method,
      ).not.toBe(403);
    }
  });
});
