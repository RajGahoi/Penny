import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const holder = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock("@/server/db", () => ({ getDb: () => holder.db }));

import {
  clearHomeCache,
  homeCacheKey,
  readHomeCache,
  writeHomeCache,
} from "@/server/lib/home-cache";

beforeEach(() => {
  holder.db = new Database(":memory:");
  holder.db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY)");
  clearHomeCache();
  process.env.PENNY_HOME_CACHE = "1";
});
afterEach(() => {
  holder.db.close();
  delete process.env.PENNY_HOME_CACHE;
  vi.useRealTimers();
});

describe("Home cache", () => {
  it("serves a fresh key and drops it after any write", () => {
    const key = homeCacheKey(1, "2026-05-01", "2026-05-31", "?owner=alice");
    writeHomeCache(key, { spent: 10 });
    expect(readHomeCache(key)).toEqual({ spent: 10 });

    holder.db.prepare("INSERT INTO t DEFAULT VALUES").run();
    expect(readHomeCache(key)).toBeNull();
  });

  it("keeps owner/month variants separate", () => {
    writeHomeCache(homeCacheKey(1, "2026-05-01", "2026-05-31", "?owner=alice"), "alice");
    writeHomeCache(homeCacheKey(1, "2026-05-01", "2026-05-31", "?owner=bob"), "bob");
    expect(readHomeCache(homeCacheKey(1, "2026-05-01", "2026-05-31", "?owner=alice"))).toBe(
      "alice",
    );
    expect(readHomeCache(homeCacheKey(1, "2026-05-01", "2026-05-31", "?owner=bob"))).toBe("bob");
  });

  it("evicts the oldest entry when the cache is full", () => {
    const keys = Array.from({ length: 33 }, (_, i) =>
      homeCacheKey(1, "2026-05-01", "2026-05-31", `?i=${i}`),
    );
    for (const key of keys) writeHomeCache(key, key);
    expect(readHomeCache(keys[0])).toBeNull();
    expect(readHomeCache(keys[32])).toBe(keys[32]);
  });

  it("expires after five minutes and can be disabled", () => {
    vi.useFakeTimers();
    const key = homeCacheKey(1, "2026-05-01", "2026-05-31", "");
    writeHomeCache(key, { spent: 10 });
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    expect(readHomeCache(key)).toBeNull();

    writeHomeCache(key, { spent: 11 });
    process.env.PENNY_HOME_CACHE = "0";
    expect(readHomeCache(key)).toBeNull();
  });
});
