import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { contentSecurityPolicy } from "@/lib/csp";

// L6 security: response headers are part of the policy, so a silently removed directive fails
// here. The existing tests/security-headers.test.ts covers the base set; this file covers the
// attack-specific additions and the environment-dependent ones.

type Header = { key: string; value: string };
type Rule = { source: string; headers: Header[] };

async function rules(config = nextConfig): Promise<Rule[]> {
  return ((await config.headers?.()) ?? []) as Rule[];
}

async function headersFor(source: string, config = nextConfig): Promise<Record<string, string>> {
  const rule = (await rules(config)).find((r) => r.source === source);
  expect(rule, `no header rule for ${source}`).toBeTruthy();
  return Object.fromEntries(rule!.headers.map((h) => [h.key, h.value]));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("security headers: attack surface", () => {
  it("blocks inline event handlers and unknown cross-domain policy files", async () => {
    expect(contentSecurityPolicy("x")).toContain("script-src-attr 'none'");
    const h = await headersFor("/:path*");
    expect(h["X-Permitted-Cross-Domain-Policies"]).toBe("none");
  });

  it("does not pin HSTS on loopback", async () => {
    const h = await headersFor("/:path*");
    expect(h["Strict-Transport-Security"]).toBeUndefined();
  });

  it("keeps API responses out of every cache", async () => {
    expect(await headersFor("/api/:path*")).toEqual({ "Cache-Control": "no-store" });
  });
});

describe("security headers: remote TLS", () => {
  it.each(["named", "quick"])("adds HSTS when remote access is %s", async (mode) => {
    vi.stubEnv("PENNY_REMOTE_ACCESS", mode);
    vi.resetModules();
    const config = (await import("../../next.config")).default;
    const h = await headersFor("/:path*", config);
    expect(h["Strict-Transport-Security"]).toBe("max-age=31536000; includeSubDomains");
  });
});
