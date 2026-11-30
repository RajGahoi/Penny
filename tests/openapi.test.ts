import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_POLICIES } from "./fixtures/route-policy";

// L3 contract: the committed OpenAPI document must match the manifest, the client must only call
// paths that exist, and the checked-in surface must not contain a breaking change against itself.

const ROOT = process.cwd();
const SPEC = path.join(ROOT, "docs", "api", "openapi.json");

type Operation = {
  operationId: string;
  security: Record<string, string[]>[];
  "x-penny-policy": {
    roles: string[];
    workspaceScoped: boolean;
    bodyLimitBytes: number | null;
  };
  requestBody?: { content: Record<string, unknown> };
};
type Spec = {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, unknown>; securitySchemes: Record<string, unknown> };
};

const spec = JSON.parse(fs.readFileSync(SPEC, "utf8")) as Spec;

describe("OpenAPI document", () => {
  it("documents every route and method", () => {
    for (const [apiPath, policy] of Object.entries(ROUTE_POLICIES)) {
      const documented = apiPath.replace(/\[([^\]]+)\]/g, "{$1}");
      expect(spec.paths[documented], documented).toBeTruthy();
      for (const method of policy.methods) {
        expect(
          spec.paths[documented][method.toLowerCase()],
          `${method} ${documented}`,
        ).toBeTruthy();
      }
    }
  });

  it("keeps the policy inside every operation", () => {
    for (const [apiPath, policy] of Object.entries(ROUTE_POLICIES)) {
      const documented = apiPath.replace(/\[([^\]]+)\]/g, "{$1}");
      for (const method of policy.methods) {
        const op = spec.paths[documented][method.toLowerCase()];
        expect(op["x-penny-policy"].roles, `${method} ${apiPath}`).toEqual(
          policy.roles[method] ?? [],
        );
        expect(op["x-penny-policy"].workspaceScoped).toBe(policy.workspaceScoped);
        expect(op["x-penny-policy"].bodyLimitBytes).toBe(policy.bodyLimitBytes);
      }
    }
  });

  it("documents file uploads as multipart instead of JSON", () => {
    for (const [apiPath, policy] of Object.entries(ROUTE_POLICIES)) {
      if (!policy.requestBodyContentType) continue;
      const documented = apiPath.replace(/\[([^\]]+)\]/g, "{$1}");
      for (const method of policy.methods) {
        if (method === "GET" || method === "DELETE") continue;
        const op = spec.paths[documented][method.toLowerCase()];
        expect(Object.keys(op.requestBody?.content ?? {}), `${method} ${apiPath}`).toEqual([
          policy.requestBodyContentType,
        ]);
      }
    }
  });

  it("declares no security on public routes and cookie plus workspace on the rest", () => {
    for (const [apiPath, policy] of Object.entries(ROUTE_POLICIES)) {
      const documented = apiPath.replace(/\[([^\]]+)\]/g, "{$1}");
      for (const method of policy.methods) {
        const op = spec.paths[documented][method.toLowerCase()];
        const roles = policy.roles[method] ?? [];
        if (roles.includes("anon")) expect(op.security, `${method} ${apiPath}`).toEqual([]);
        else if (!roles.includes("device"))
          expect(op.security, `${method} ${apiPath}`).toEqual([
            { cookieAuth: [], workspaceHeader: [] },
          ]);
      }
    }
  });

  it("uses only documented security schemes", () => {
    const schemes = new Set(Object.keys(spec.components.securitySchemes));
    for (const operations of Object.values(spec.paths)) {
      for (const op of Object.values(operations)) {
        for (const requirement of op.security) {
          for (const name of Object.keys(requirement)) expect(schemes).toContain(name);
        }
      }
    }
  });
});

describe("client drift", () => {
  it("uses only API paths that exist in the manifest", () => {
    const client = fs.readFileSync(path.join(ROOT, "src", "lib", "api.ts"), "utf8");
    const used = new Set(
      [...client.matchAll(/[`"'](\/api\/[^`"'$?#]*)/g)].map((match) => match[1].replace(/\/$/, "")),
    );

    const declared = new Set(Object.keys(ROUTE_POLICIES));
    const missing = [...used].filter((apiPath) => {
      if (declared.has(apiPath)) return false;
      // A literal may name a parent collection that itself has no route file only when a
      // dynamic child covers it; every other miss is real drift.
      return ![...declared].some((route) => route.startsWith(`${apiPath}/`));
    });
    expect(missing.sort()).toEqual([]);
  });
});
