import { describe, expect, it } from "vitest";
import { summarize } from "../scripts/qa/load-lib.mjs";

describe("load summarize", () => {
  it("reports 100% failure when no request completed and errors were recorded", () => {
    const dead = summarize(
      { requests: { total: 0, average: 0 }, errors: 150_000, latency: {} },
      500,
    );
    expect(dead.requests).toBe(0);
    expect(dead.errors).toBe(150_000);
    expect(dead.errorRate).toBe(1);
  });

  it("uses autocannon's request total and keeps the p95 and error rate numeric", () => {
    const summary = summarize(
      {
        requests: { total: 1_000, average: 100 },
        errors: 5,
        non2xx: 5,
        latency: { p97_5: 12 },
      },
      500,
    );
    expect(summary.requests).toBe(1_000);
    expect(summary.errorRate).toBe(0.01);
    expect(summary.p95Ms).toBe(12);
    expect(summary.rps).toBe(100);
  });
});
