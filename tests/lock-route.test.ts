import { describe, it, expect, beforeEach, vi } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const post = (body: unknown) =>
  new Request("http://localhost/api/lock", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-lock-route-"));
  vi.resetModules();
  globalThis.__pennyDataKey = undefined;
  globalThis.__pennySessions = undefined;
  globalThis.__pennyUnlockFails = undefined;
});

describe("POST /api/lock passkey removal", () => {
  it("requires the current secret and removes only after it is verified", async () => {
    const { getKey } = await import("@/server/lib/encryption");
    const lock = await import("@/server/lib/app-lock");
    getKey();
    await lock.enableLock("correct horse", 15);
    lock.addPasskey(
      {
        id: "pk",
        publicKey: "x",
        counter: 0,
        rpID: "localhost",
        prfSalt: "s".repeat(43),
      },
      crypto.randomBytes(32),
    );

    const { POST } = await import("@/app/api/lock/route");

    const denied = await POST(post({ action: "passkey-remove", id: "pk" }));
    expect(denied.status).toBe(401);
    expect(lock.listPasskeys()).toHaveLength(1);
    lock.succeeded();

    const wrong = await POST(post({ action: "passkey-remove", id: "pk", current: "wrong" }));
    expect(wrong.status).toBe(401);
    expect(lock.listPasskeys()).toHaveLength(1);
    lock.succeeded();

    const removed = await POST(
      post({ action: "passkey-remove", id: "pk", current: "correct horse" }),
    );
    expect(removed.status).toBe(200);
    expect(lock.listPasskeys()).toHaveLength(0);
  });
});
