import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { generateKeyPairSync, sign } from "node:crypto";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { lockFilePath } from "@/server/lib/encryption";
import {
  clearAccessJwksCache,
  setAccessJwksForTests,
  type Jwk,
} from "@/server/remote-access/access-jwt";

const team = "team.cloudflareaccess.com";
const aud = "aud-tag-123";
const host = "penny.example.com";
const tsHost = "penny.tailnet.ts.net";
const tsUser = "owner@example.com";
const serveMarker = "tailscale.com/s/serve-headers";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = publicKey.export({ format: "jwk" }) as Jwk;
jwk.kid = "proxy-test";
jwk.alg = "RS256";

const previous = {
  mode: process.env.PENNY_REMOTE_ACCESS,
  host: process.env.PENNY_REMOTE_HOST,
  team: process.env.PENNY_CF_ACCESS_TEAM_DOMAIN,
  aud: process.env.PENNY_CF_ACCESS_AUD,
  ack: process.env.PENNY_REMOTE_QUICK_ACK,
  users: process.env.PENNY_REMOTE_USERS,
};

function token(): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "proxy-test" })).toString(
    "base64url",
  );
  const payload = Buffer.from(
    JSON.stringify({
      iss: `https://${team}`,
      aud,
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: "test",
    }),
  ).toString("base64url");
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString(
    "base64url",
  );
  return `${header}.${payload}.${signature}`;
}

const remoteReq = (extra: Record<string, string> = {}) =>
  new NextRequest(`http://127.0.0.1:3000/api/health`, {
    method: "GET",
    headers: { host, ...extra },
  });

const tailscaleReq = (extra: Record<string, string> = {}) =>
  new NextRequest(`http://127.0.0.1:3000/api/health`, {
    method: "GET",
    headers: { host: tsHost, ...extra },
  });

function setNamedEnv(): void {
  process.env.PENNY_REMOTE_ACCESS = "named";
  process.env.PENNY_REMOTE_HOST = host;
  process.env.PENNY_CF_ACCESS_TEAM_DOMAIN = team;
  process.env.PENNY_CF_ACCESS_AUD = aud;
  delete process.env.PENNY_REMOTE_USERS;
}

function setProxyEnv(users = tsUser): void {
  process.env.PENNY_REMOTE_ACCESS = "proxy";
  process.env.PENNY_REMOTE_HOST = tsHost;
  process.env.PENNY_REMOTE_USERS = users;
  delete process.env.PENNY_CF_ACCESS_TEAM_DOMAIN;
  delete process.env.PENNY_CF_ACCESS_AUD;
}

describe("proxy: remote access", () => {
  beforeAll(() => {
    fs.rmSync(path.join(process.env.PENNY_DATA_DIR!, "remote-access.json"), { force: true });
    fs.writeFileSync(lockFilePath(), "{}");
    setAccessJwksForTests(team, [jwk]);
    setNamedEnv();
  });
  afterAll(() => {
    fs.rmSync(lockFilePath(), { force: true });
    fs.rmSync(path.join(process.env.PENNY_DATA_DIR!, "remote-access.json"), { force: true });
    clearAccessJwksCache();
    for (const [key, value] of Object.entries(previous)) {
      const name =
        key === "mode"
          ? "PENNY_REMOTE_ACCESS"
          : key === "host"
            ? "PENNY_REMOTE_HOST"
            : key === "team"
              ? "PENNY_CF_ACCESS_TEAM_DOMAIN"
              : key === "aud"
                ? "PENNY_CF_ACCESS_AUD"
                : key === "users"
                  ? "PENNY_REMOTE_USERS"
                  : "PENNY_REMOTE_QUICK_ACK";
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it("refuses a remote host without a Cloudflare Access token", () => {
    expect(proxy(remoteReq()).status).toBe(403);
  });

  it("refuses a tampered token", () => {
    const valid = token();
    const [header, payload, signature] = valid.split(".");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    claims.sub = "tampered";
    const tampered = `${header}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.${signature}`;
    expect(proxy(remoteReq({ "cf-access-jwt-assertion": tampered })).status).toBe(403);
  });

  it("accepts a valid token on a remote host", () => {
    expect(proxy(remoteReq({ "cf-access-jwt-assertion": token() })).status).toBe(200);
  });

  it("fails closed when Access is only partially configured", () => {
    delete process.env.PENNY_CF_ACCESS_TEAM_DOMAIN;
    expect(proxy(remoteReq({ "cf-access-jwt-assertion": token() })).status).toBe(503);
    process.env.PENNY_CF_ACCESS_TEAM_DOMAIN = team;
    delete process.env.PENNY_CF_ACCESS_AUD;
    expect(proxy(remoteReq({ "cf-access-jwt-assertion": token() })).status).toBe(503);
    process.env.PENNY_CF_ACCESS_AUD = aud;
  });

  it("refuses a remote request while the app lock is off", () => {
    fs.rmSync(lockFilePath(), { force: true });
    expect(proxy(remoteReq({ "cf-access-jwt-assertion": token() })).status).toBe(403);
    fs.writeFileSync(lockFilePath(), "{}");
  });

  it("gates a quick tunnel behind the explicit acknowledgement", () => {
    process.env.PENNY_REMOTE_ACCESS = "quick";
    delete process.env.PENNY_REMOTE_QUICK_ACK;
    expect(proxy(remoteReq()).status).toBe(403);
    process.env.PENNY_REMOTE_QUICK_ACK = "1";
    expect(proxy(remoteReq()).status).toBe(200);
    setNamedEnv();
  });

  it("refuses a Tailscale request without the Serve marker or a user", () => {
    setProxyEnv();
    try {
      expect(proxy(tailscaleReq()).status).toBe(403);
      expect(proxy(tailscaleReq({ "tailscale-user-login": tsUser })).status).toBe(403);
      expect(proxy(tailscaleReq({ "tailscale-headers-info": "not-tailscale" })).status).toBe(403);
      expect(
        proxy(tailscaleReq({ "tailscale-user-login": tsUser, "tailscale-headers-info": "spoof" }))
          .status,
      ).toBe(403);
    } finally {
      setNamedEnv();
    }
  });

  it("refuses a Tailscale user outside the allowlist and accepts a listed one", () => {
    setProxyEnv();
    try {
      expect(
        proxy(
          tailscaleReq({
            "tailscale-user-login": "stranger@example.com",
            "tailscale-headers-info": serveMarker,
          }),
        ).status,
      ).toBe(403);
      const res = proxy(
        tailscaleReq({
          "tailscale-user-login": "Owner@Example.com",
          "tailscale-headers-info": serveMarker,
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("strict-transport-security")).toContain("max-age=31536000");
    } finally {
      setNamedEnv();
    }
  });

  it("fails closed when proxy mode has no users, and never trusts a non-tailnet host", () => {
    setProxyEnv("");
    try {
      expect(
        proxy(
          tailscaleReq({
            "tailscale-user-login": tsUser,
            "tailscale-headers-info": serveMarker,
          }),
        ).status,
      ).toBe(503);
      expect(proxy(tailscaleReq({ "tailscale-headers-info": serveMarker })).status).toBe(503);
      expect(proxy(remoteReq()).status).toBe(403);
    } finally {
      setNamedEnv();
    }
  });

  it("does not send HSTS to a local request while proxy mode is on", () => {
    setProxyEnv();
    try {
      const res = proxy(
        new NextRequest("http://127.0.0.1:3000/api/health", {
          method: "GET",
          headers: { host: "127.0.0.1" },
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("strict-transport-security")).toBeNull();
    } finally {
      setNamedEnv();
    }
  });

  it("drops every Tailscale header when the host is not the configured remote host", () => {
    setProxyEnv();
    try {
      // The forged headers must not even reach the check: the host guard rejects first.
      expect(
        proxy(
          remoteReq({
            "tailscale-user-login": tsUser,
            "tailscale-headers-info": serveMarker,
          }),
        ).status,
      ).toBe(403);
      const off = new NextRequest("http://127.0.0.1:3000/api/health", {
        method: "GET",
        headers: { host: "127.0.0.1", "tailscale-user-login": tsUser },
      });
      expect(proxy(off).status).toBe(200);
    } finally {
      setNamedEnv();
    }
  });

  it("turns the allowlist into a kill switch when the environment says off", () => {
    setProxyEnv("");
    try {
      expect(proxy(tailscaleReq({ "tailscale-headers-info": serveMarker })).status).toBe(503);
      process.env.PENNY_REMOTE_ACCESS = "off";
      expect(
        proxy(
          tailscaleReq({
            "tailscale-user-login": tsUser,
            "tailscale-headers-info": serveMarker,
          }),
        ).status,
      ).toBe(403);
    } finally {
      setNamedEnv();
    }
  });
});
