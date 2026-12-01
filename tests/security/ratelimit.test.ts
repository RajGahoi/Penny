import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { underRateLimit } from "@/lib/quick-add";

// L6 security: brute force and token floods. Quick-add has a per-device window; sign-in has
// per-username and per-IP lockouts after repeated failures.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-ratelimit-"));

describe("quick-add device window", () => {
  it("admits the limit, refuses the next one, and frees the slot after the window", () => {
    const hits = new Map<number, number[]>();
    const start = 1_000_000;

    for (let i = 0; i < 20; i++) {
      expect(underRateLimit(hits, 7, start + i)).toBe(true);
    }
    expect(underRateLimit(hits, 7, start + 20)).toBe(false);

    // Another device is unaffected.
    expect(underRateLimit(hits, 8, start + 20)).toBe(true);

    // Once the first hit leaves the window, one more is allowed.
    expect(underRateLimit(hits, 7, start + 60_001)).toBe(true);
  });

  it("keeps the map bounded to the window instead of growing forever", () => {
    const hits = new Map<number, number[]>();
    for (let i = 0; i < 100; i++) underRateLimit(hits, 1, i * 1_000, 5, 10_000);
    expect(hits.get(1)!.length).toBeLessThanOrEqual(5);
  });
});

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as { status?: number }).status;
  }
}

describe("sign-in lockout", () => {
  let userAccess: typeof import("@/server/lib/user-access");
  let db: Database.Database;

  beforeAll(async () => {
    db = (await import("@/server/db")).getDb();
    userAccess = await import("@/server/lib/user-access");
    userAccess.createUser("Owner", "lockout-owner", "a-long-owner-password", true);
  });

  it("blocks after five wrong passwords and keeps blocking", () => {
    for (let i = 0; i < 5; i++) {
      expect(() => userAccess.loginUser("lockout-owner", "wrong-password-1")).toThrow();
    }
    expect(statusOf(() => userAccess.loginUser("lockout-owner", "wrong-password-1"))).toBe(429);
  });

  it("still refuses the correct password while blocked", () => {
    expect(statusOf(() => userAccess.loginUser("lockout-owner", "a-long-owner-password"))).toBe(
      429,
    );
  });

  it("does not reveal whether a username exists", () => {
    const missing = () => userAccess.loginUser("no-such-user", "wrong-password-1");
    expect(missing).toThrow();
    try {
      missing();
    } catch (error) {
      expect((error as { message: string }).message).toBe("Invalid credentials");
    }
  });

  it("reads the client IP from Cloudflare first, then the first forwarded hop", () => {
    const from = (headers: Record<string, string>) =>
      userAccess.clientIp(new Request("http://localhost/api/access", { headers }));
    expect(from({ "cf-connecting-ip": "203.0.113.9" })).toBe("203.0.113.9");
    expect(from({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" })).toBe("198.51.100.4");
    expect(from({})).toBe("local");
  });

  it("blocks an IP across usernames after ten failures, and another IP still works", () => {
    userAccess.createUser("IP Owner", "ip-owner", "a-long-ip-password", true);
    const ip = "203.0.113.55";
    for (let i = 0; i < 10; i++)
      expect(() => userAccess.loginUser(`missing-${i}`, "wrong-password-1", ip)).toThrow();
    expect(statusOf(() => userAccess.loginUser("ip-owner", "a-long-ip-password", ip))).toBe(429);
    expect(() =>
      userAccess.loginUser("ip-owner", "a-long-ip-password", "203.0.113.56"),
    ).not.toThrow();
  });

  it("issues a session that works, then stops working after sign-out", () => {
    db.prepare("DELETE FROM access_attempts WHERE username=?").run("lockout-owner");

    const token = userAccess.loginUser("lockout-owner", "a-long-owner-password");
    const request = new Request("http://localhost/api/home", {
      headers: { cookie: `${userAccess.USER_COOKIE}=${token}` },
    });
    expect(userAccess.currentUser(request)?.username).toBe("lockout-owner");

    userAccess.endUserSession(request);
    expect(userAccess.currentUser(request)).toBeNull();
  });
});
