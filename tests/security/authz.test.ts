import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { ROUTE_POLICIES, type HttpMethod, type RouteRole } from "../fixtures/route-policy";

// L6 security: the generated authorization matrix. Every route and method in the manifest is
// exercised through the real proxy for each role, so a policy change cannot pass silently and a
// new route without a declaration fails the manifest test before it can reach this one.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-authz-"));
process.env.PENNY_DEMO = "0";
process.env.PENNY_UPDATE_CHECK = "0";

const DENIED = new Set([401, 403]);
const PUBLIC = new Set(["/api/access", "/api/health", "/api/health/ready", "/api/lock/unlock"]);

type Cookies = { anon: null; viewer: string; editor: string; admin: string; foreign: string };

let cookies: Cookies;
let foreignWorkspace = 1;

beforeAll(async () => {
  const { getDb } = await import("@/server/db");
  const { createUser, newSession, USER_COOKIE } = await import("@/server/lib/user-access");
  const db = getDb();

  const adminId = createUser("Owner", "matrix-owner", "a-long-owner-password", true);
  const viewerId = createUser("Viewer", "matrix-viewer", "a-long-viewer-password");
  const editorId = createUser("Editor", "matrix-editor", "a-long-editor-password");
  const foreignId = createUser("Foreign", "matrix-foreign", "a-long-foreign-password");

  db.prepare(
    "INSERT INTO workspace_members (user_id, workspace_id, role) VALUES (?,1,'viewer')",
  ).run(viewerId);
  db.prepare(
    "INSERT INTO workspace_members (user_id, workspace_id, role) VALUES (?,1,'editor')",
  ).run(editorId);

  foreignWorkspace = Number(
    db.prepare("INSERT INTO workspaces (name, slug) VALUES ('Foreign', 'matrix-foreign')").run()
      .lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO workspace_members (user_id, workspace_id, role) VALUES (?,?,'editor')",
  ).run(foreignId, foreignWorkspace);

  cookies = {
    anon: null,
    viewer: `${USER_COOKIE}=${newSession(viewerId)}`,
    editor: `${USER_COOKIE}=${newSession(editorId)}`,
    admin: `${USER_COOKIE}=${newSession(adminId)}`,
    foreign: `${USER_COOKIE}=${newSession(foreignId)}`,
  };
});

async function call(
  apiPath: string,
  method: HttpMethod,
  cookie: string | null,
  workspace = "1",
): Promise<Response> {
  const { proxy } = await import("@/proxy");
  return proxy(
    new NextRequest(`http://127.0.0.1${apiPath}`, {
      method,
      headers: {
        host: "127.0.0.1",
        origin: "http://127.0.0.1",
        "content-type": "application/json",
        "x-workspace-id": workspace,
        ...(cookie ? { cookie } : {}),
      },
    }),
  );
}

const ROLE_COOKIE: Record<Exclude<RouteRole, "device">, keyof Cookies> = {
  anon: "anon",
  viewer: "viewer",
  editor: "editor",
  admin: "admin",
};

const routes = Object.entries(ROUTE_POLICIES).flatMap(([apiPath, policy]) =>
  policy.methods.map((method) => ({ apiPath, method, policy })),
);

describe("authz matrix: manifest roles match the proxy for every route and method", () => {
  it("has a matrix large enough to be meaningful", () => {
    expect(routes.length).toBeGreaterThan(250);
  });

  for (const { apiPath, method, policy } of routes) {
    it(`${method} ${apiPath}`, async () => {
      const methodRoles = policy.roles[method] ?? [];
      for (const role of ["anon", "viewer", "editor", "admin"] as const) {
        const res = await call(apiPath, method, cookies[ROLE_COOKIE[role]]);
        expect(res.status, `${role} ${method} ${apiPath}`).toBeLessThan(500);
        // Public paths skip the session check for everyone; a device-token path bypasses cookies
        // entirely, so even an owner without the bearer token is refused there.
        const allowed = methodRoles.includes("anon")
          ? true
          : methodRoles.includes("device")
            ? false
            : methodRoles.includes(role) || role === "admin";
        if (allowed)
          expect(DENIED.has(res.status), `${role} should pass ${method} ${apiPath}`).toBe(false);
        else
          expect(DENIED.has(res.status), `${role} should be denied ${method} ${apiPath}`).toBe(
            true,
          );
      }

      if (methodRoles.includes("device")) {
        const res = await call(apiPath, method, null);
        expect(res.status, `device ${method} ${apiPath}`).toBe(401);
      }
    });
  }
});

describe("authz matrix: workspace isolation", () => {
  const scoped = routes.filter((r) => r.policy.workspaceScoped);

  it("covers every workspace-scoped route", () => {
    expect(scoped.length).toBeGreaterThan(200);
  });

  for (const { apiPath, method } of scoped) {
    it(`foreign workspace is 403 on ${method} ${apiPath}`, async () => {
      const res = await call(apiPath, method, cookies.foreign, "1");
      expect(res.status, `foreign ${method} ${apiPath}`).toBe(403);
    });
  }
});

describe("authz matrix: public surface", () => {
  it("admits exactly the documented endpoints without a session", async () => {
    const publicPaths = Object.entries(ROUTE_POLICIES)
      .filter(([, policy]) => Object.values(policy.roles).flat().includes("anon"))
      .map(([apiPath]) => apiPath)
      .sort();
    expect(publicPaths).toEqual([...PUBLIC].sort());
  });
});
