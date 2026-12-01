import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";

// L6 security: the Host header gate that defeats DNS rebinding. A hostile name pointed at
// 127.0.0.1 must be refused before any route or session check runs.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-host-"));
process.env.PENNY_DEMO = "0";

let proxy: typeof import("@/proxy").proxy;

beforeAll(async () => {
  await import("@/server/db").then(({ getDb }) => getDb());
  proxy = (await import("@/proxy")).proxy;
});

function call(host: string, pathname = "/api/health"): Response {
  return proxy(
    new NextRequest(`http://127.0.0.1${pathname}`, {
      headers: { host },
    }),
  );
}

describe("Host gate", () => {
  it("admits the loopback names with and without a port", () => {
    for (const host of [
      "127.0.0.1",
      "127.0.0.1:3000",
      "localhost",
      "localhost:41234",
      "[::1]:3000",
    ]) {
      expect(call(host).status, host).not.toBe(403);
    }
  });

  it("refuses public names, lookalikes, userinfo, trailing dots and missing hosts", () => {
    for (const host of [
      "evil.example",
      "penny.example",
      "127.0.0.1.evil.example",
      "localhost.evil.example",
      "localhost.",
      "localhost:3000@evil.example",
      "127.0.0.1@evil.example",
      "2130706433",
      "0x7f000001",
      "127.1",
      "127.000.000.001",
      "loca1host",
      "paypal.com",
      "xn--80ak6aa92e.com",
      "",
    ]) {
      expect(call(host).status, host).toBe(403);
    }

    const noHost = proxy(new NextRequest("http://127.0.0.1/api/health"));
    expect(noHost.status).toBe(403);
  });

  it("answers the health probe even while refusing a hostile name", async () => {
    const good = call("127.0.0.1");
    const bad = call("evil.example");
    expect(good.status).toBe(200);
    expect(bad.status).toBe(403);
  });

  it("applies the gate to pages too, not only the API", () => {
    expect(call("evil.example", "/transactions").status).toBe(403);
    expect(call("127.0.0.1", "/transactions").status).not.toBe(403);
  });
});
