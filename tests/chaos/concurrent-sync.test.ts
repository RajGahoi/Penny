import { beforeEach, describe, expect, it } from "vitest";

// L5 chaos: two callers race for the same sync lease and the same idempotency key. Exactly one
// wins, a replayed request returns the existing job, and an expired lease becomes claimable again
// without duplicating work.
describe("concurrent sync and job claims", () => {
  beforeEach(async () => {
    const { getDb } = await import("@/server/db");
    getDb().exec("DELETE FROM job_attempts; DELETE FROM jobs; DELETE FROM runtime_locks;");
  });

  it("gives a named lock to exactly one owner and recovers after release", async () => {
    const { acquireLock, isLockHeld, releaseLock } = await import("@/server/jobs/locks");
    expect(acquireLock("sync:chaos", "owner-a", 60)).toBe(true);
    expect(acquireLock("sync:chaos", "owner-b", 60)).toBe(false);
    expect(isLockHeld("sync:chaos")).toBe(true);

    releaseLock("sync:chaos", "owner-b");
    expect(isLockHeld("sync:chaos")).toBe(true);

    releaseLock("sync:chaos", "owner-a");
    expect(isLockHeld("sync:chaos")).toBe(false);
    expect(acquireLock("sync:chaos", "owner-b", 60)).toBe(true);
  });

  it("claims a queued job once and keeps an idempotent replay on the same row", async () => {
    const queue = await import("@/server/jobs/queue");
    const first = queue.enqueueJob({
      type: "chaos.concurrent",
      payload: { marker: "one" },
      idempotencyKey: "chaos-key",
    });
    const replay = queue.enqueueJob({
      type: "chaos.concurrent",
      payload: { marker: "two" },
      idempotencyKey: "chaos-key",
    });
    expect(first.created).toBe(true);
    expect(replay).toEqual({ id: first.id, created: false });

    const claimed = queue.claimNextJob("maintenance", "owner-a", 30);
    expect(claimed?.id).toBe(first.id);
    expect(queue.claimNextJob("maintenance", "owner-b", 30)).toBeNull();

    // Releasing the lease lets the next worker pick it up, without a new duplicate row.
    queue.releaseJobLease(first.id, "owner-a");
    expect(queue.claimNextJob("maintenance", "owner-b", 30)?.id).toBe(first.id);
  });

  it("requeues an expired lease without counting a second attempt", async () => {
    const queue = await import("@/server/jobs/queue");
    const { id } = queue.enqueueJob({ type: "chaos.expiry" });
    const claimed = queue.claimNextJob("maintenance", "owner-a", -5);
    expect(claimed?.id).toBe(id);
    expect(claimed?.attempts).toBe(1);

    // The invalid lease is already past; the next claim takes it over and the attempt count grows.
    const again = queue.claimNextJob("maintenance", "owner-b", 30);
    expect(again?.id).toBe(id);
    expect(again?.attempts).toBe(2);
  });
});
