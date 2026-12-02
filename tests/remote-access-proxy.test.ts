import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// L1/L6: proxy-mode configuration is pure normalization plus one JSON file. These tests must not
// see a developer's data folder, so PENNY_DATA_DIR is set before the modules are imported.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-remote-proxy-"));

const lib = await import("@/lib/remote-access");
const remote = await import("@/server/remote-access/config");
const encryption = await import("@/server/lib/encryption");

const HOST = "penny.tailnet-name.ts.net";
const USER = "owner@example.com";

const cleanEnv = () => {
  delete process.env.PENNY_REMOTE_ACCESS;
  delete process.env.PENNY_REMOTE_HOST;
  delete process.env.PENNY_REMOTE_USERS;
  delete process.env.PENNY_CF_ACCESS_TEAM_DOMAIN;
  delete process.env.PENNY_CF_ACCESS_AUD;
};

describe("remote access normalization", () => {
  it("accepts proxy as a mode and rejects anything else", () => {
    expect(lib.parseRemoteAccessMode("proxy")).toBe("proxy");
    expect(lib.parseRemoteAccessMode("tailscale")).toBeNull();
    expect(lib.parseRemoteAccessMode(undefined)).toBeNull();
  });

  it("normalizes the user allowlist: comma/space, lowercase, dedupe, max 20", () => {
    expect(
      lib.normalizeRemoteUsers(" Owner@Example.com,partner@example.com  third@example.com "),
    ).toEqual(["owner@example.com", "partner@example.com", "third@example.com"]);
    expect(lib.normalizeRemoteUsers(["A@EXAMPLE.COM", "a@example.com"])).toEqual(["a@example.com"]);
    const many = Array.from({ length: 30 }, (_, index) => `user${index}@example.com`).join(" ");
    expect(lib.normalizeRemoteUsers(many)).toHaveLength(20);
    expect(lib.normalizeRemoteUsers(["not-an-email", "a@example.com"])).toEqual(["a@example.com"]);
  });

  it("rejects encoded words, Unicode and whitespace in a Tailscale login", () => {
    expect(lib.invalidRemoteUsers("=?UTF-8?Q?owner?=@example.com")).toHaveLength(1);
    expect(lib.invalidRemoteUsers("owner@ex\u00e4mple.com")).toHaveLength(1);
    expect(lib.normalizeRemoteUsers("owner @example.com")).toEqual([]);
  });

  it("normalizes a Serve identity and refuses RFC 2047 or non-ASCII values", () => {
    expect(lib.normalizeTailscaleLogin(" Owner@Example.com ")).toBe("owner@example.com");
    expect(lib.normalizeTailscaleLogin("=?UTF-8?Q?owner?=@example.com")).toBeNull();
    expect(lib.normalizeTailscaleLogin("owner@ex\u00e4mple.com")).toBeNull();
    expect(lib.normalizeTailscaleLogin("owner @example.com")).toBeNull();
    expect(lib.normalizeTailscaleLogin(undefined)).toBeNull();
  });

  it("requires a .ts.net MagicDNS name and refuses every IP address", () => {
    expect(lib.normalizeTailscaleHost("Penny.Tailnet-Name.ts.net.")).toBe(HOST);
    expect(lib.normalizeTailscaleHost(`https://${HOST}/`)).toBe(HOST);
    for (const bad of [
      "penny.example.com",
      "ts.net",
      ".ts.net",
      "0.0.0.0",
      "100.64.0.1",
      "100.127.255.254",
      "127.0.0.1",
      "192.168.1.5",
      "10.0.0.1",
      "169.254.1.1",
      "[fd00::1]",
      "penny..tailnet.ts.net",
    ])
      expect(lib.normalizeTailscaleHost(bad), bad).toBeNull();
  });
});

describe("remote access proxy configuration", () => {
  beforeAll(() => {
    cleanEnv();
    fs.writeFileSync(encryption.lockFilePath(), "{}");
  });
  afterAll(() => {
    cleanEnv();
    fs.rmSync(encryption.lockFilePath(), { force: true });
  });

  it("saves a Tailscale configuration and reports it as configured", () => {
    const status = remote.setRemoteAccess({
      mode: "proxy",
      host: HOST,
      users: ["Owner@Example.com", "owner@example.com", "partner@example.com"],
      teamDomain: "ignored.cloudflareaccess.com",
      aud: "ignored",
    });
    expect(status).toMatchObject({
      mode: "proxy",
      host: HOST,
      users: ["owner@example.com", "partner@example.com"],
      identity: "tailscale",
      accessConfigured: true,
      teamDomain: null,
      aud: null,
    });
    expect(remote.getRemoteAccess()).toMatchObject({
      mode: "proxy",
      source: "file",
      users: ["owner@example.com", "partner@example.com"],
    });
  });

  it("refuses proxy without users, without a .ts.net host, or with a bad user", () => {
    const code = (fn: () => void) => {
      try {
        fn();
      } catch (error) {
        return error as InstanceType<typeof remote.RemoteAccessError>;
      }
      return null;
    };
    expect(code(() => remote.setRemoteAccess({ mode: "proxy", host: HOST }))).toMatchObject({
      code: "users_required",
      status: 400,
    });
    expect(
      code(() => remote.setRemoteAccess({ mode: "proxy", host: HOST, users: [] })),
    ).toMatchObject({ code: "users_required", status: 400 });
    expect(
      code(() => remote.setRemoteAccess({ mode: "proxy", host: HOST, users: ["x"] })),
    ).toMatchObject({ code: "bad_users", status: 400 });
    for (const bad of ["penny.example.com", "100.64.0.1", "0.0.0.0"]) {
      expect(
        code(() => remote.setRemoteAccess({ mode: "proxy", host: bad, users: [USER] })),
        bad,
      ).toMatchObject({ code: "host_required", status: 400 });
    }
  });

  it("lets env users override the file and falls back to them when env is empty", () => {
    try {
      process.env.PENNY_REMOTE_USERS = "ENV@Example.com";
      expect(remote.getRemoteAccess().users).toEqual(["env@example.com"]);
      process.env.PENNY_REMOTE_USERS = " , ";
      expect(remote.getRemoteAccess().users).toEqual(["owner@example.com", "partner@example.com"]);
      // An explicit but invalid list fails closed; it must not fall back to the saved allowlist.
      process.env.PENNY_REMOTE_USERS = "not-an-email";
      expect(remote.getRemoteAccess().users).toEqual([]);
      process.env.PENNY_REMOTE_ACCESS = "proxy";
      process.env.PENNY_REMOTE_HOST = "not-a-tailnet.example.com";
      expect(remote.getRemoteAccess().host).toBeNull();
      delete process.env.PENNY_REMOTE_ACCESS;
      delete process.env.PENNY_REMOTE_HOST;
    } finally {
      delete process.env.PENNY_REMOTE_USERS;
      delete process.env.PENNY_REMOTE_ACCESS;
      delete process.env.PENNY_REMOTE_HOST;
    }
  });

  it("does not merge a saved host or users when the environment turns access off", () => {
    try {
      process.env.PENNY_REMOTE_ACCESS = "off";
      const config = remote.getRemoteAccess();
      expect(config).toMatchObject({ mode: "off", host: null, users: [], source: "env" });
      expect(remote.remoteAccessStatus()).toMatchObject({
        mode: "off",
        host: null,
        accessConfigured: false,
        identity: null,
      });
    } finally {
      delete process.env.PENNY_REMOTE_ACCESS;
    }
  });

  it("keeps named mode working and requires its Cloudflare fields", () => {
    const code = (fn: () => void) => {
      try {
        fn();
      } catch (error) {
        return error as InstanceType<typeof remote.RemoteAccessError>;
      }
      return null;
    };
    expect(
      code(() => remote.setRemoteAccess({ mode: "named", host: "penny.example.com" })),
    ).toMatchObject({ code: "access_required" });
    const status = remote.setRemoteAccess({
      mode: "named",
      host: "penny.example.com",
      teamDomain: "team.cloudflareaccess.com",
      aud: "aud-1",
    });
    expect(status).toMatchObject({
      mode: "named",
      identity: "cloudflare",
      accessConfigured: true,
    });
    remote.disableRemoteAccess();
    expect(remote.getRemoteAccess().mode).toBe("off");
  });
});
