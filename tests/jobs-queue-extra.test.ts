import type Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

// L1: the durable job queue. Idempotency, lease expiry, retry backoff, dead letters and cancel are
// the difference between a sync that resumes and a sync that runs twice or vanishes.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-jobs-"));

let queue: typeof import("@/server/jobs/queue");
let db: Database.Database;

beforeAll(async () => {
  db = (await import("@/server/db")).getDb();
  queue = await import("@/server/jobs/queue");
});

beforeEach(() => {
  db.exec("DELETE FROM job_attempts; DELETE FROM jobs;");
});

describe("job queue", () => {
  it("enqueues once per idempotency key and reads it back", () => {
    const first = queue.enqueueJob({
      type: "repair.data",
      idempotencyKey: "repair-1",
      payload: { scope: "x" },
    });
    const second = queue.enqueueJob({ type: "repair.data", idempotencyKey: "repair-1" });
    expect(first.created).toBe(true);
    expect(second).toEqual({ id: first.id, created: false });

    const job = queue.getJob(first.id);
    expect(job).toMatchObject({ type: "repair.data", lane: "critical", status: "queued" });
  });

  it("claims the next critical job, heartbeats, saves state and completes", () => {
    const { id } = queue.enqueueJob({ type: "integrity.check", payload: {} });
    const claimed = queue.claimNextJob("critical", "worker-a");
    expect(claimed?.id).toBe(id);
    expect(claimed?.attempts).toBe(1);

    expect(queue.heartbeatJob(id, "worker-a")).toBe(true);
    expect(queue.heartbeatJob(id, "wrong-owner")).toBe(false);
    queue.saveJobState(id, { step: 2 });
    expect(queue.getJob(id)?.state_json).toContain('"step":2');

    queue.completeJob(id, "worker-a");
    expect(queue.getJob(id)?.status).toBe("succeeded");
  });

  it("returns a dead letter after the attempt cap, then retries or cancels it", () => {
    const { id } = queue.enqueueJob({ type: "repair.data", maxAttempts: 1 });
    queue.claimNextJob("critical", "worker-b");

    expect(
      queue.failJob({
        id,
        owner: "worker-b",
        errorCode: "boom",
        error: "nope",
        retryDelaysMs: [0],
        maxAttempts: 1,
      }),
    ).toBe("dead");
    expect(queue.getJob(id)?.status).toBe("dead");
    expect(queue.listDeadLetters().some((job) => job.id === id)).toBe(true);
    expect(queue.queueStats().deadLetters).toBeGreaterThan(0);

    expect(queue.retryDeadJob(id)).toBe(true);
    expect(queue.getJob(id)?.status).toBe("queued");
    expect(queue.cancelJob(id)).toBe(true);
    expect(queue.getJob(id)?.status).toBe("cancelled");
  });

  it("requeues a job with an expired lease and releases a held one", () => {
    const { id } = queue.enqueueJob({ type: "repair.data" });
    queue.claimNextJob("critical", "worker-c");
    db.prepare("UPDATE jobs SET lease_expires_at = '2000-01-01 00:00:00' WHERE id = ?").run(id);
    expect(queue.requeueExpiredLeases()).toBeGreaterThanOrEqual(1);
    expect(queue.getJob(id)?.status).toBe("queued");

    const claimed = queue.claimSpecificJob(id, "inline");
    expect(claimed?.lease_owner).toBe("inline");
    queue.releaseJobLease(id, "inline");
    expect(queue.getJob(id)?.status).toBe("queued");
  });

  it("claims a specific job only while it is queued and reports queue stats", () => {
    const { id } = queue.enqueueJob({ type: "folder.scan", lane: "maintenance" });
    const claimed = queue.claimSpecificJob(id, "inline");
    expect(claimed?.id).toBe(id);
    expect(queue.claimSpecificJob(id, "other")).toBeNull();

    const stats = queue.queueStats();
    expect(stats.byLane.maintenance).toBe(1);
    expect(stats.byStatus.leased).toBe(1);
    expect(stats.deadLetters).toBe(0);
  });

  it("reconciles orphaned attempts left by a restart", () => {
    const { id } = queue.enqueueJob({ type: "repair.data" });
    queue.claimNextJob("critical", "worker-d");
    expect(queue.reconcileOrphanAttempts()).toBeGreaterThanOrEqual(1);
    expect(queue.getJob(id)).not.toBeNull();
  });
});
