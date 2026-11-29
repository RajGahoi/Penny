import { generateKeyPairSync, sign } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  clearAccessJwksCache,
  setAccessJwksForTests,
  verifyAccessJwtSync,
  type Jwk,
} from "@/server/remote-access/access-jwt";

// L6 security: a Cloudflare Access assertion is the only proof a remote request may enter Penny.
// The verifier must reject alg=none, kid confusion, expired tokens, a wrong audience or issuer,
// and an empty key set instead of trusting the header.
const teamDomain = "team.cloudflareaccess.com";
const aud = "aud-tag-123";
const now = Date.UTC(2026, 0, 1, 12, 0, 0);

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = publicKey.export({ format: "jwk" }) as Jwk;
jwk.kid = "test-key";
jwk.alg = "RS256";

const other = generateKeyPairSync("rsa", { modulusLength: 2048 });

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function token(
  payload: Record<string, unknown> = {},
  header: Record<string, unknown> = { alg: "RS256", kid: "test-key" },
  key: typeof privateKey | null = privateKey,
): string {
  const head = encode(header);
  const body = encode({
    iss: `https://${teamDomain}`,
    aud,
    exp: Math.floor(now / 1000) + 3600,
    sub: "user-1",
    ...payload,
  });
  const signature = key
    ? sign("RSA-SHA256", Buffer.from(`${head}.${body}`), key).toString("base64url")
    : "";
  return `${head}.${body}.${signature}`;
}

const verify = (value: string) => verifyAccessJwtSync(value, { teamDomain, aud, now });

beforeAll(() => {
  setAccessJwksForTests(teamDomain, [jwk], now);
});

afterAll(() => {
  clearAccessJwksCache();
});

describe("Cloudflare Access JWT", () => {
  it("accepts a correctly signed assertion and exposes the identity", () => {
    const result = verify(token());
    expect(result.ok).toBe(true);
    expect(result.payload?.sub).toBe("user-1");
  });

  it("rejects alg=none even with a valid payload", () => {
    expect(verify(token({}, { alg: "none", kid: "test-key" }, null))).toEqual({
      ok: false,
      reason: "bad_header",
    });
  });

  it("rejects a token with no kid or an unknown kid", () => {
    expect(verify(token({}, { alg: "RS256" }))).toEqual({ ok: false, reason: "bad_header" });
    expect(verify(token({}, { alg: "RS256", kid: "other" }))).toEqual({
      ok: false,
      reason: "unknown_kid",
    });
  });

  it("rejects a signature made with another key", () => {
    expect(verify(token({}, { alg: "RS256", kid: "test-key" }, other.privateKey))).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects expired and not-yet-valid tokens, allowing the documented skew", () => {
    expect(verify(token({ exp: Math.floor(now / 1000) - 120 }))).toEqual({
      ok: false,
      reason: "expired",
    });
    expect(verify(token({ nbf: Math.floor(now / 1000) + 120 }))).toEqual({
      ok: false,
      reason: "not_yet_valid",
    });
    expect(verify(token({ exp: Math.floor(now / 1000) - 30 })).ok).toBe(true);
  });

  it("rejects a wrong audience and a wrong issuer", () => {
    expect(verify(token({ aud: "another-app" }))).toEqual({ ok: false, reason: "bad_audience" });
    expect(verify(token({ iss: "https://evil.example" }))).toEqual({
      ok: false,
      reason: "bad_issuer",
    });
  });

  it("accepts an audience array that contains the configured tag", () => {
    expect(verify(token({ aud: ["another-app", aud] })).ok).toBe(true);
  });

  it("fails closed with no keys, a stale key set and a malformed token", () => {
    clearAccessJwksCache();
    expect(verify(token())).toEqual({ ok: false, reason: "jwks_unavailable" });

    setAccessJwksForTests(teamDomain, [jwk], now - 3 * 60 * 60_000);
    expect(verify(token())).toEqual({ ok: false, reason: "jwks_stale" });

    setAccessJwksForTests(teamDomain, [jwk], now);
    expect(verify("not-a-token")).toEqual({ ok: false, reason: "malformed" });
    expect(verify("a.b.c")).toEqual({ ok: false, reason: "bad_header" });
  });
});
