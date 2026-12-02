import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

// The Home cache invalidates on the app connection's total_changes(). If HTTP metrics write through
// that same connection, every request invalidates the cache and /api/home falls out of the load
// budget. This test pins the separate connection.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-metrics-conn-"));

const { closeDb, getDb } = await import("@/server/db");
const { recordMetric } = await import("@/server/observability/metrics");
const { dataDir, dbPath } = await import("@/server/lib/data-dir");

describe("metrics connection", () => {
  it("records a metric without changing the app connection's total_changes", () => {
    const app = getDb();
    const before = (app.prepare("SELECT total_changes() AS n").get() as { n: number }).n;

    recordMetric("test_metric", { route: "unit" });

    const after = (app.prepare("SELECT total_changes() AS n").get() as { n: number }).n;
    expect(after).toBe(before);

    const observer = new Database(dbPath(dataDir()), { readonly: true });
    try {
      const row = observer
        .prepare("SELECT count AS n FROM metrics_daily WHERE name='test_metric'")
        .get() as { n: number };
      expect(row.n).toBe(1);
    } finally {
      observer.close();
    }
  });

  it("closeDb releases the metrics connection too", () => {
    closeDb();
    const observer = new Database(dbPath(dataDir()));
    try {
      observer.prepare("SELECT 1").get();
    } finally {
      observer.close();
    }
  });
});
