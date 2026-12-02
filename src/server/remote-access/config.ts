import "server-only";

import fs from "node:fs";
import path from "node:path";
import { dataDir } from "@/server/lib/data-dir";
import { writeOwnerOnly } from "@/server/lib/encryption";
import { isLockEnabled } from "@/server/lib/app-lock";
import { logError } from "@/server/lib/log";
import {
  invalidRemoteUsers,
  normalizeAudience,
  normalizeRemoteHost,
  normalizeRemoteUsers,
  normalizeTailscaleHost,
  normalizeTeamDomain,
  parseRemoteAccessMode,
  type RemoteAccessConfig,
  type RemoteAccessMode,
  type RemoteAccessStatus,
  type RemoteIdentity,
} from "@/lib/remote-access";

const FILE = "remote-access.json";

export class RemoteAccessError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "RemoteAccessError";
  }
}

function remoteAccessPath(): string {
  return path.join(dataDir(), FILE);
}

function readFileConfig(): RemoteAccessConfig | null {
  try {
    const raw = fs.readFileSync(remoteAccessPath(), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const row = parsed as Record<string, unknown>;
    const mode = parseRemoteAccessMode(row.mode);
    if (!mode) return null;
    return {
      version: 1,
      mode,
      host: mode === "proxy" ? normalizeTailscaleHost(row.host) : normalizeRemoteHost(row.host),
      teamDomain: normalizeTeamDomain(row.teamDomain),
      aud: normalizeAudience(row.aud),
      users: normalizeRemoteUsers(row.users),
      updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export interface EffectiveRemoteAccess {
  mode: RemoteAccessMode;
  host: string | null;
  teamDomain: string | null;
  aud: string | null;
  users: string[];
  source: "env" | "file" | "default";
  updatedAt: string | null;
}

function defaultConfig(updatedAt: string | null = null): EffectiveRemoteAccess {
  return {
    mode: "off",
    host: null,
    teamDomain: null,
    aud: null,
    users: [],
    source: "default",
    updatedAt,
  };
}

/** Whitespace and separators alone mean "not set"; any real entry means the env owns the list. */
function definesUsers(value: string | undefined): boolean {
  return (value ?? "").split(/[\s,;]+/).some((item) => item.trim().length > 0);
}

export function getRemoteAccess(): EffectiveRemoteAccess {
  const envMode = parseRemoteAccessMode(process.env.PENNY_REMOTE_ACCESS);
  const file = readFileConfig();
  if (envMode) {
    // A kill switch must not merge a host or users from the file: otherwise the configured
    // remote host would stay in the allowlist while the operator believes access is off.
    if (envMode === "off") return { ...defaultConfig(file?.updatedAt ?? null), source: "env" };
    const rawEnvHost = process.env.PENNY_REMOTE_HOST;
    const envHost =
      envMode === "proxy" ? normalizeTailscaleHost(rawEnvHost) : normalizeRemoteHost(rawEnvHost);
    // An invalid explicit value must fail closed, not silently fall back to a stale saved host.
    const host =
      envHost ??
      (rawEnvHost?.trim()
        ? null
        : envMode === "proxy"
          ? normalizeTailscaleHost(file?.host)
          : (file?.host ?? null));
    const rawUsers = process.env.PENNY_REMOTE_USERS;
    const envUsers = normalizeRemoteUsers(rawUsers);
    return {
      mode: envMode,
      host,
      teamDomain:
        envMode === "proxy"
          ? null
          : (normalizeTeamDomain(process.env.PENNY_CF_ACCESS_TEAM_DOMAIN) ??
            file?.teamDomain ??
            null),
      aud:
        envMode === "proxy"
          ? null
          : (normalizeAudience(process.env.PENNY_CF_ACCESS_AUD) ?? file?.aud ?? null),
      users: definesUsers(rawUsers) ? envUsers : (file?.users ?? []),
      source: "env",
      updatedAt: file?.updatedAt ?? null,
    };
  }
  if (file) {
    // PENNY_REMOTE_USERS overrides the saved allowlist even when the mode itself comes from the
    // file; an empty variable means "not set", so the saved list stays in use.
    const rawUsers = process.env.PENNY_REMOTE_USERS;
    const envUsers = normalizeRemoteUsers(rawUsers);
    return {
      ...file,
      users: definesUsers(rawUsers) ? envUsers : file.users,
      source: "file",
    };
  }
  return defaultConfig();
}

function identityOf(mode: RemoteAccessMode): RemoteIdentity {
  if (mode === "named") return "cloudflare";
  if (mode === "proxy") return "tailscale";
  return null;
}

export function remoteAccessStatus(): RemoteAccessStatus {
  const config = getRemoteAccess();
  return {
    mode: config.mode,
    host: config.host,
    lockEnabled: isLockEnabled(),
    accessConfigured:
      config.mode === "named"
        ? !!(config.teamDomain && config.aud)
        : config.mode === "proxy"
          ? !!(config.host && config.users.length > 0)
          : false,
    teamDomain: config.teamDomain,
    aud: config.aud,
    users: config.users,
    identity: identityOf(config.mode),
    source: config.source,
    updatedAt: config.updatedAt,
  };
}

function isLocalHostname(host: string): boolean {
  return (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)
  );
}

function assertConfigured(input: {
  mode: RemoteAccessMode;
  host: string | null;
  teamDomain: string | null;
  aud: string | null;
  users: string[];
}): void {
  if (input.mode === "off") return;
  if (!isLockEnabled())
    throw new RemoteAccessError("Turn on the app lock before remote access", "lock_required", 409);
  if (input.mode === "proxy") {
    if (!input.host)
      throw new RemoteAccessError(
        "A Tailscale Serve hostname ending in .ts.net is required",
        "host_required",
        400,
      );
    if (input.users.length === 0)
      throw new RemoteAccessError("Add at least one allowed Tailscale user", "users_required", 400);
    return;
  }
  if (!input.host)
    throw new RemoteAccessError("A remote hostname is required", "host_required", 400);
  if (isLocalHostname(input.host))
    throw new RemoteAccessError("Use a public hostname, not a local address", "local_host", 400);
  if (input.mode === "named") {
    if (!input.teamDomain)
      throw new RemoteAccessError(
        "A Cloudflare Access team domain is required",
        "access_required",
        400,
      );
    if (!input.aud)
      throw new RemoteAccessError(
        "A Cloudflare Access audience is required",
        "access_required",
        400,
      );
  }
}

export function setRemoteAccess(input: {
  mode: unknown;
  host?: unknown;
  teamDomain?: unknown;
  aud?: unknown;
  users?: unknown;
}): RemoteAccessStatus {
  const mode = parseRemoteAccessMode(input.mode);
  if (!mode) throw new RemoteAccessError("Invalid remote access mode", "bad_mode", 400);
  if (mode === "off") {
    fs.rmSync(remoteAccessPath(), { force: true });
    return remoteAccessStatus();
  }
  const users = normalizeRemoteUsers(input.users);
  if (mode === "proxy" && invalidRemoteUsers(input.users).length > 0)
    throw new RemoteAccessError(
      "Allowed users must be plain ASCII email addresses",
      "bad_users",
      400,
    );
  const config = {
    mode,
    host: mode === "proxy" ? normalizeTailscaleHost(input.host) : normalizeRemoteHost(input.host),
    teamDomain: mode === "proxy" ? null : normalizeTeamDomain(input.teamDomain),
    aud: mode === "proxy" ? null : normalizeAudience(input.aud),
    users,
  };
  assertConfigured(config);
  const payload: RemoteAccessConfig = {
    version: 1,
    ...config,
    updatedAt: new Date().toISOString(),
  };
  writeOwnerOnly(remoteAccessPath(), JSON.stringify(payload, null, 2));
  return remoteAccessStatus();
}

export function disableRemoteAccess(): RemoteAccessStatus {
  try {
    fs.rmSync(remoteAccessPath(), { force: true });
  } catch (error) {
    logError("remote-access/disable", error);
  }
  return remoteAccessStatus();
}

export function isRemoteHost(host: string | null, configuredHost: string | null): boolean {
  if (!host || !configuredHost) return false;
  const raw = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
  return raw.toLowerCase() === configuredHost.toLowerCase();
}
