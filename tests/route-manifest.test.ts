import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_POLICIES, type HttpMethod } from "./fixtures/route-policy";

// L0 policy gate: the route manifest is the single declaration of every API route. A route that is
// added, removed or changes its exported methods without a matching manifest entry fails here, so
// the authz matrix (tests/security/authz.test.ts) can never silently miss a route.

const API_DIR = path.join(process.cwd(), "src", "app", "api");
const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function routeFiles(dir = API_DIR, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) routeFiles(full, out);
    else if (entry.name === "route.ts") out.push(full);
  }
  return out;
}

function apiPathOf(file: string): string {
  const rel = path.relative(API_DIR, file).replace(/\\/g, "/");
  return "/api/" + rel.replace(/\/?route\.ts$/, "");
}

function exportedMethods(source: string): HttpMethod[] {
  return METHODS.filter((method) => new RegExp(`^export const ${method}\\s*=`, "m").test(source));
}

const discovered = routeFiles().map((file) => ({
  path: apiPathOf(file),
  methods: exportedMethods(fs.readFileSync(file, "utf8")),
}));

const declaredPaths = Object.keys(ROUTE_POLICIES).sort();
const discoveredPaths = discovered.map((r) => r.path).sort();

describe("route manifest: every route is declared", () => {
  it("discovers a non-trivial API surface", () => {
    expect(discovered.length).toBeGreaterThan(100);
  });

  it("has no route file without a manifest entry", () => {
    expect(discoveredPaths.filter((p) => !(p in ROUTE_POLICIES))).toEqual([]);
  });

  it("has no manifest entry without a route file", () => {
    expect(declaredPaths.filter((p) => !discoveredPaths.includes(p))).toEqual([]);
  });

  it("declares the exact exported methods for every route", () => {
    const mismatches = discovered
      .map((route) => ({
        path: route.path,
        declared: [...ROUTE_POLICIES[route.path].methods].sort(),
        actual: [...route.methods].sort(),
      }))
      .filter((row) => JSON.stringify(row.declared) !== JSON.stringify(row.actual));
    expect(mismatches).toEqual([]);
  });
});

describe("route manifest: declarations carry real policy", () => {
  const allRoles = (policy: (typeof ROUTE_POLICIES)[string]) => Object.values(policy.roles).flat();

  it("gives every route and method at least one role", () => {
    for (const [route, policy] of Object.entries(ROUTE_POLICIES)) {
      for (const method of policy.methods) {
        expect(policy.roles[method]?.length ?? 0, `${method} ${route}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the unauthenticated surface to the documented four endpoints", () => {
    const anon = Object.entries(ROUTE_POLICIES)
      .filter(([, policy]) => allRoles(policy).includes("anon"))
      .map(([route]) => route)
      .sort();
    expect(anon).toEqual(["/api/access", "/api/health", "/api/health/ready", "/api/lock/unlock"]);
  });

  it("declares the device-token exception only for quick-add", () => {
    const device = Object.entries(ROUTE_POLICIES)
      .filter(([, policy]) => allRoles(policy).includes("device"))
      .map(([route]) => route);
    expect(device).toEqual(["/api/quick-add"]);
    expect(ROUTE_POLICIES["/api/quick-add"].rateLimit).toEqual({ limit: 20, windowMs: 60_000 });
  });

  it("gives import its larger body limit and every other route the default", () => {
    const IMPORT_LIMIT = 16 * 1024 * 1024;
    const DEFAULT_LIMIT = 1024 * 1024;
    for (const [route, policy] of Object.entries(ROUTE_POLICIES)) {
      const expected = route.startsWith("/api/import") ? IMPORT_LIMIT : DEFAULT_LIMIT;
      expect(policy.bodyLimitBytes, route).toBe(expected);
    }
  });

  it("declares every route under /api/ops as admin only", () => {
    const ops = Object.entries(ROUTE_POLICIES).filter(([route]) => route.startsWith("/api/ops/"));
    expect(ops.length).toBeGreaterThan(0);
    for (const [route, policy] of ops) {
      for (const method of policy.methods) {
        expect(policy.roles[method], `${method} ${route}`).toEqual(["admin"]);
      }
    }
  });

  it("marks every route path as a valid API path", () => {
    for (const route of declaredPaths) {
      expect(route.startsWith("/api/"), route).toBe(true);
      expect(route.endsWith("/"), route).toBe(false);
      expect(route.includes("//"), route).toBe(false);
    }
  });
});
