import "server-only";

import { getDb } from "@/server/db";

/**
 * Home is the heaviest read and is requested repeatedly with the same month/owner. A short,
 * mutation-aware cache keeps the 10-connection p95 under the 500 ms budget. It is not a second
 * source of truth: every write through the app connection changes SQLite's total_changes(), and a
 * changed counter throws the entry away before it is served.
 */
interface Entry {
  payload: unknown;
  expiresAt: number;
  changes: number;
}

const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 32;
const cache = new Map<string, Entry>();

function homeCacheEnabled(): boolean {
  return process.env.PENNY_HOME_CACHE !== "0";
}

function totalChanges(): number {
  return (getDb().prepare("SELECT total_changes() AS n").get() as { n: number }).n;
}

export function homeCacheKey(
  workspaceId: number,
  from: string,
  to: string,
  search: string,
): string {
  // `search` carries ?owner= and ?month=; both change the payload and both belong in the key.
  return `${workspaceId}|${from}|${to}|${search}`;
}

export function readHomeCache(key: string): unknown | null {
  if (!homeCacheEnabled()) return null;
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now() || entry.changes !== totalChanges()) {
    cache.delete(key);
    return null;
  }
  return entry.payload;
}

export function writeHomeCache(key: string, payload: unknown): void {
  if (!homeCacheEnabled()) return;
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { payload, expiresAt: Date.now() + TTL_MS, changes: totalChanges() });
}

export function clearHomeCache(): void {
  cache.clear();
}
