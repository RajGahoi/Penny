import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isAllowedHost, isPrivateLanName } from "@/lib/host-guard";
import { normalizeOllamaUrl } from "@/lib/url-guard";
import { fuzzOptions } from "./support";

// L6 fuzz: the two URL boundaries a local-first app exposes. Host headers decide whether a
// DNS-rebinding page may talk to Penny, and the Ollama URL decides where transaction text goes.

describe("isAllowedHost", () => {
  it("accepts only the loopback names and the configured extras", () => {
    for (const host of [
      "127.0.0.1",
      "127.0.0.1:3000",
      "localhost",
      "localhost:3000",
      "[::1]",
      "[::1]:3000",
      "penny.localhost",
    ]) {
      expect(isAllowedHost(host), host).toBe(true);
    }
    for (const host of [
      "evil.com",
      "127.0.0.1.evil.com",
      "localhost.evil.com",
      "localhost.",
      "2130706433",
      "0x7f000001",
      "127.1",
      "127.0.0.1@evil.com",
      "evil.com#127.0.0.1",
      "localhost:3000@evil.com",
      "",
      null,
    ]) {
      expect(isAllowedHost(host), String(host)).toBe(false);
    }
  });

  it("admits private LAN names only when LAN access is on", () => {
    expect(isAllowedHost("192.168.1.20:3000")).toBe(false);
    expect(isAllowedHost("192.168.1.20:3000", [], true)).toBe(true);
    expect(isAllowedHost("10.0.0.5", [], true)).toBe(true);
    expect(isAllowedHost("172.16.4.4", [], true)).toBe(true);
    expect(isAllowedHost("172.32.4.4", [], true)).toBe(false);
    expect(isAllowedHost("penny.local", [], true)).toBe(true);
    expect(isAllowedHost("penny.local", [], false)).toBe(false);
  });

  it("never accepts a random hostname as loopback", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (host) => {
        const name = host.split(":")[0].toLowerCase();
        const safe =
          isAllowedHost(host) === false ||
          ["127.0.0.1", "localhost", "[::1]", "penny.localhost"].includes(name);
        expect(safe, host).toBe(true);
      }),
      fuzzOptions,
    );
  });
});

describe("isPrivateLanName", () => {
  it("rejects public and malformed addresses", () => {
    for (const name of [
      "8.8.8.8",
      "1.1.1.1",
      "256.1.1.1",
      "192.169.1.1",
      "[2001:db8::1]",
      "example.com",
    ]) {
      expect(isPrivateLanName(name), name).toBe(false);
    }
  });
});

describe("normalizeOllamaUrl", () => {
  it("keeps loopback and strips path, query and fragment", () => {
    expect(normalizeOllamaUrl("http://127.0.0.1:11434/api/tags?x=1")).toBe(
      "http://127.0.0.1:11434",
    );
    expect(normalizeOllamaUrl("http://localhost:11434")).toBe("http://localhost:11434");
    // URL normalises decimal and hex loopback forms to the dotted quad.
    expect(normalizeOllamaUrl("http://2130706433:11434")).toBe("http://127.0.0.1:11434");
  });

  it("refuses metadata, private LAN, lookalike and credential-bearing URLs", () => {
    for (const url of [
      "http://169.254.169.254/latest/meta-data",
      "http://192.168.1.1:11434",
      "http://10.0.0.1",
      "http://127.0.0.1.evil.com",
      "http://user:pass@127.0.0.1:11434",
      "file:///etc/passwd",
      "gopher://127.0.0.1",
      "javascript:alert(1)",
      "not a url",
    ]) {
      expect(normalizeOllamaUrl(url, false), url).toBeNull();
    }
  });

  it("allows a remote host only behind the explicit opt-in", () => {
    expect(normalizeOllamaUrl("https://ollama.example.com", true)).toBe(
      "https://ollama.example.com",
    );
  });

  it("never returns a URL with credentials for any fuzzed input", () => {
    fc.assert(
      fc.property(fc.webUrl({ validSchemes: ["http", "https"] }), (value) => {
        const out = normalizeOllamaUrl(value, true);
        if (out) {
          const url = new URL(out);
          expect(url.username).toBe("");
          expect(url.password).toBe("");
          expect(["http:", "https:"]).toContain(url.protocol);
        }
      }),
      fuzzOptions,
    );
  });
});
