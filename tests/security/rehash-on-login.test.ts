import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { randomBytes, scryptSync } from "node:crypto";
import Database from "better-sqlite3";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import { runMigrations } from "@/server/db/migrate";
import { createUser, loginUser } from "@/server/lib/user-access";

function legacyHash(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function storedHash(id: number): string {
  return (
    holder.db.prepare("SELECT password_hash FROM app_users WHERE id=?").get(id) as {
      password_hash: string;
    }
  ).password_hash;
}

function hashFormat(stored: string) {
  const [scheme, cost, salt, hash] = stored.split("$");
  return { scheme, cost, salt, hash };
}

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as { status?: number }).status;
  }
}

beforeEach(() => {
  holder.db = new Database(":memory:");
  runMigrations(holder.db);
  holder.db.pragma("foreign_keys=ON");
  holder.db.prepare("DELETE FROM access_attempts").run();
  holder.db.prepare("DELETE FROM user_sessions").run();
  holder.db.prepare("DELETE FROM app_users").run();
});
afterEach(() => holder.db.close());

describe("rehash on login", () => {
  it("writes new passwords at the new scrypt cost with a versioned format", () => {
    const id = createUser("Owner", "hash-owner", "a-long-owner-password", true);
    const stored = hashFormat(storedHash(id));
    expect(stored.scheme).toBe("scrypt");
    expect(stored.cost).toBe("17");
    expect(stored.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(stored.hash).toMatch(/^[0-9a-f]{128}$/);
  });

  it("upgrades a legacy hash only after a successful login", () => {
    const id = createUser("Owner", "legacy-owner", "a-long-owner-password", true);
    const legacy = legacyHash("a-long-owner-password");
    holder.db.prepare("UPDATE app_users SET password_hash=? WHERE id=?").run(legacy, id);

    expect(() => loginUser("legacy-owner", "wrong-password-1", "10.0.0.1")).toThrow();
    expect(storedHash(id)).toBe(legacy);

    loginUser("legacy-owner", "a-long-owner-password", "10.0.0.1");
    expect(hashFormat(storedHash(id))).toMatchObject({ scheme: "scrypt", cost: "17" });
    expect(() => loginUser("legacy-owner", "a-long-owner-password", "10.0.0.1")).not.toThrow();
  });
});

describe("per-IP login limit", () => {
  it("locks the user and the address after repeated failures", () => {
    createUser("Owner", "ip-owner", "a-long-owner-password", true);
    for (let i = 0; i < 5; i++) {
      expect(() => loginUser("ip-owner", "wrong-password-1", "203.0.113.7")).toThrow();
    }
    expect(statusOf(() => loginUser("ip-owner", "wrong-password-1", "203.0.113.7"))).toBe(429);
    expect(statusOf(() => loginUser("ip-owner", "a-long-owner-password", "203.0.113.7"))).toBe(429);
    expect(statusOf(() => loginUser("ip-owner", "a-long-owner-password", "198.51.100.9"))).toBe(
      429,
    );
  });

  it("keeps the legacy username bucket when no address is supplied", () => {
    createUser("Owner", "no-ip-owner", "a-long-owner-password", true);
    holder.db
      .prepare("INSERT INTO access_attempts(username,failures,blocked_until) VALUES (?,?,?)")
      .run("no-ip-owner", 5, Date.now() + 60_000);
    expect(statusOf(() => loginUser("no-ip-owner", "a-long-owner-password"))).toBe(429);
    holder.db.prepare("DELETE FROM access_attempts WHERE username=?").run("no-ip-owner");
    expect(() => loginUser("no-ip-owner", "a-long-owner-password")).not.toThrow();
  });
});
