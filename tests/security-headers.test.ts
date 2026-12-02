import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { contentSecurityPolicy } from "@/lib/csp";

// The browser-facing security policy is code (next.config.ts and the proxy), so it gets a test:
// a header quietly removed during a refactor fails here instead of in an audit.

type Header = { key: string; value: string };

const headersFor = async (source: string): Promise<Record<string, string>> => {
  const rules = (await nextConfig.headers?.()) ?? [];
  const rule = rules.find((r) => r.source === source);
  expect(rule, `no header rule for ${source}`).toBeTruthy();
  return Object.fromEntries((rule!.headers as Header[]).map((h) => [h.key, h.value]));
};

describe("security headers", () => {
  it("locks the app down for every path", async () => {
    // ZAP 10037: never advertise the framework version.
    expect(nextConfig.poweredByHeader).toBe(false);
    const h = await headersFor("/:path*");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("no-referrer");
    expect(h["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(h["Cross-Origin-Resource-Policy"]).toBe("same-origin");
    expect(h["X-DNS-Prefetch-Control"]).toBe("off");

    const permissions = h["Permissions-Policy"];
    for (const feature of ["camera=()", "microphone=()", "geolocation=()", "payment=()"]) {
      expect(permissions, feature).toContain(feature);
    }
  });

  it("keeps a strict CSP with a per-request script nonce and no eval outside development", () => {
    const csp = contentSecurityPolicy("test-nonce");
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(csp, directive).toContain(directive);
    }
    expect(csp).toContain("script-src 'self' 'nonce-test-nonce' 'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("http:");
    expect(csp).not.toContain("https:");
  });

  it("keeps the static global-error page working with the legacy inline policy", () => {
    const csp = contentSecurityPolicy("", true);
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("strict-dynamic");
  });

  it("never caches the service worker, so an update ships immediately", async () => {
    expect((await headersFor("/sw.js"))["Cache-Control"]).toContain("no-cache");
  });
});
