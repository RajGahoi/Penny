import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// L6 security: the Playwright reset endpoint. It may exist only when PENNY_E2E=1 and the request
// addresses loopback. In any other build it answers 404, and a hostile Host header answers 403
// before the route touches the database.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-e2e-reset-"));

type Route = typeof import("@/app/api/e2e/reset/route");
let POST: Route["POST"];
let db: Database.Database;

function request(host = "127.0.0.1"): Request {
  return new Request("http://127.0.0.1/api/e2e/reset", {
    method: "POST",
    headers: { host },
  });
}

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  POST = (await import("@/app/api/e2e/reset/route")).POST;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("E2E reset endpoint", () => {
  it("answers 404 when PENNY_E2E is off", async () => {
    vi.stubEnv("PENNY_E2E", "0");
    const res = await POST(request());
    expect(res.status).toBe(404);
  });

  it("answers 404 on a hosted deployment even when the env is on", async () => {
    vi.stubEnv("PENNY_E2E", "1");
    vi.stubEnv("VERCEL", "1");
    const res = await POST(request());
    expect(res.status).toBe(404);
  });

  it("answers 403 for a non-loopback host even when the env is on", async () => {
    vi.stubEnv("PENNY_E2E", "1");
    for (const host of ["evil.example", "localhost.evil.example", "127.0.0.1@evil.example"]) {
      const res = await POST(request(host));
      expect(res.status, host).toBe(403);
    }
  });

  it("clears household data on loopback and keeps accounts, workspaces and settings", async () => {
    vi.stubEnv("PENNY_E2E", "1");
    const { createUser } = await import("@/server/lib/user-access");
    createUser("Owner", "e2e-reset-owner", "a-long-owner-password", true);
    db.prepare(
      "INSERT INTO audit_log (actor, action, entity_type) VALUES ('owner', 'test', 'test')",
    ).run();
    const usersBefore = (db.prepare("SELECT COUNT(*) AS n FROM app_users").get() as { n: number })
      .n;

    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, cleared: expect.any(Number) });

    const usersAfter = (db.prepare("SELECT COUNT(*) AS n FROM app_users").get() as { n: number }).n;
    expect(usersAfter).toBe(usersBefore);
    expect((db.prepare("SELECT COUNT(*) AS n FROM audit_log").get() as { n: number }).n).toBe(0);
  });

  it("does not clear while the env is off, even on loopback", async () => {
    vi.stubEnv("PENNY_E2E", "0");
    db.prepare(
      "INSERT INTO audit_log (actor, action, entity_type) VALUES ('owner', 'keep', 'test')",
    ).run();

    expect((await POST(request())).status).toBe(404);
    expect(
      (db.prepare("SELECT COUNT(*) AS n FROM audit_log").get() as { n: number }).n,
    ).toBeGreaterThan(0);
  });
});
