import { describe, expect, it } from "vitest";
import { handle } from "@/server/lib/api-error";

// L5 resilience: SQLite and lock failures are expected, not bugs. They must reach the client as a
// coded answer, never as a stack trace or a generic 500 that hides a full disk or a locked file.
function routeThatThrows(error: unknown) {
  return handle("resilience-test", (_request: Request) => {
    throw error;
  });
}

const request = () => new Request("http://127.0.0.1/api/resilience", { method: "GET" });

async function answer(error: unknown) {
  const res = await routeThatThrows(error)(request());
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

function coded(code: string) {
  return Object.assign(new Error("sqlite failure"), { code });
}

describe("database failures reach the client with a code", () => {
  it("maps a busy or locked database to 503 db_busy", async () => {
    for (const code of ["SQLITE_BUSY", "SQLITE_BUSY_SNAPSHOT", "SQLITE_LOCKED"]) {
      expect(await answer(coded(code))).toMatchObject({
        status: 503,
        body: { code: "db_busy", requestId: expect.any(String) },
      });
    }
  });

  it("maps a full disk to 507 disk_full", async () => {
    expect(await answer(coded("SQLITE_FULL"))).toMatchObject({
      status: 507,
      body: { code: "disk_full" },
    });
  });

  it("maps corruption and an unreadable file to 500 db_corrupt or db_unavailable", async () => {
    expect(await answer(coded("SQLITE_CORRUPT"))).toMatchObject({
      status: 500,
      body: { code: "db_corrupt" },
    });
    expect(await answer(coded("SQLITE_NOTADB"))).toMatchObject({
      status: 500,
      body: { code: "db_corrupt" },
    });
    expect(await answer(coded("SQLITE_CANTOPEN"))).toMatchObject({
      status: 500,
      body: { code: "db_unavailable" },
    });
  });

  it("never leaks an internal message for an unknown bug", async () => {
    const { status, body } = await answer(new TypeError("secret internal detail"));
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret internal detail");
    expect(body.error).toBe("Unable to complete the request");
  });

  it("turns a locked app into the same 401 shape the proxy uses", async () => {
    const locked = Object.assign(new Error("locked"), { name: "AppLockedError" });
    expect(await answer(locked)).toMatchObject({
      status: 401,
      body: { code: "locked" },
    });
  });

  it("keeps a deliberate ApiError status and message", async () => {
    const { ApiError } = await import("@/server/lib/api-error");
    expect(await answer(new ApiError("Budget not found", 404, "not_found"))).toMatchObject({
      status: 404,
      body: { error: "Budget not found", code: "not_found" },
    });
  });
});
