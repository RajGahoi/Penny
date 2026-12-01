// Declarative policy for every API route. A new route fails tests/route-manifest.test.ts until it
// is listed here with its methods, allowed roles, workspace scoping, body limit and rate limit.
// The authz matrix in tests/security/authz.test.ts runs the real proxy against this table, so a
// change here is a security decision, not a doc edit.
//
// The data lives in route-policy.json so scripts/generate-openapi.mjs can read it without a
// TypeScript loader.
//
// roles: "anon" (no session), "device" (quick-add bearer token), "viewer", "editor", "admin".
// "admin" is allowed everywhere; viewer/editor follow allowedMemberRoute in
// src/server/lib/user-access.ts.
import policies from "./route-policy.json";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type RouteRole = "anon" | "device" | "viewer" | "editor" | "admin";

export interface RoutePolicy {
  readonly methods: readonly HttpMethod[];
  /** Allowed roles per HTTP method, so a read and a write on one path stay distinct. */
  readonly roles: Readonly<Record<string, readonly RouteRole[]>>;
  readonly workspaceScoped: boolean;
  readonly bodyLimitBytes: number | null;
  readonly rateLimit: { readonly limit: number; readonly windowMs: number } | null;
  /** A route that uploads a file reads multipart form data, not JSON. */
  readonly requestBodyContentType?: "multipart/form-data";
}

export const ROUTE_POLICIES = policies as Readonly<Record<string, RoutePolicy>>;
