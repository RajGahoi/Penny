export type RemoteAccessMode = "off" | "quick" | "named" | "proxy";

export type RemoteIdentity = "cloudflare" | "tailscale" | null;

const MAX_REMOTE_USERS = 20;

export interface RemoteAccessStatus {
  mode: RemoteAccessMode;
  host: string | null;
  lockEnabled: boolean;
  accessConfigured: boolean;
  teamDomain: string | null;
  aud: string | null;
  users: string[];
  identity: RemoteIdentity;
  source: "env" | "file" | "default";
  updatedAt: string | null;
}

export interface RemoteAccessConfig {
  version: 1;
  mode: RemoteAccessMode;
  host: string | null;
  teamDomain: string | null;
  aud: string | null;
  users: string[];
  updatedAt: string;
}

// ASCII-only mailbox used to compare a Tailscale identity header with the allowlist. A header that
// cannot be a plain email (RFC 2047 encoded words, Unicode, whitespace) can never match.
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

function ascii(value: string): boolean {
  for (const char of value)
    if (char.charCodeAt(0) < 0x20 || char.charCodeAt(0) > 0x7e) return false;
  return true;
}

function isRemoteUser(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 254 &&
    ascii(value) &&
    EMAIL_RE.test(value)
  );
}

function splitUsers(value: unknown): string[] {
  const items = Array.isArray(value)
    ? value.flatMap((entry) => (typeof entry === "string" ? entry.split(/[\s,;]+/) : []))
    : typeof value === "string"
      ? value.split(/[\s,;]+/)
      : [];
  return items.map((item) => item.trim().toLowerCase()).filter(Boolean);
}

/** Comma/space separated or an array; lowercased, ASCII emails only, de-duplicated, max 20. */
export function normalizeRemoteUsers(value: unknown): string[] {
  const seen = new Set<string>();
  for (const item of splitUsers(value)) {
    if (!isRemoteUser(item)) continue;
    seen.add(item);
    if (seen.size >= MAX_REMOTE_USERS) break;
  }
  return [...seen];
}

/** Entries that would be silently dropped by `normalizeRemoteUsers`, for a 400 instead. */
export function invalidRemoteUsers(value: unknown): string[] {
  return splitUsers(value).filter((item) => !isRemoteUser(item));
}

/** The `Tailscale-User-Login` value, or null when it is not a plain ASCII mailbox. */
export function normalizeTailscaleLogin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return null;
  if (trimmed.includes("=?") || !ascii(trimmed) || /\s/.test(trimmed)) return null;
  return isRemoteUser(trimmed) ? trimmed : null;
}

function isIPv4(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

/**
 * A Tailscale Serve hostname must be a MagicDNS name under `.ts.net`. Rejecting every IP (including
 * `0.0.0.0` and the 100.64.0.0/10 tailnet range) keeps a loopback or CGNAT address out of the
 * remote-host allowlist.
 */
export function normalizeTailscaleHost(value: unknown): string | null {
  const host = normalizeRemoteHost(value);
  if (!host) return null;
  if (host.includes(":") || host.startsWith("[") || host.includes("..")) return null;
  if (isIPv4(host)) return null;
  if (host.length <= ".ts.net".length || !host.endsWith(".ts.net")) return null;
  const labels = host.split(".");
  if (labels.some((label) => !label || label.length > 63)) return null;
  return host;
}

export function parseRemoteAccessMode(value: unknown): RemoteAccessMode | null {
  return value === "off" || value === "quick" || value === "named" || value === "proxy"
    ? value
    : null;
}

export function normalizeRemoteHost(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  const withoutScheme = trimmed.replace(/^https?:\/\//, "");
  if (!withoutScheme || withoutScheme.includes("*") || withoutScheme.includes(" ")) return null;
  const host = withoutScheme.split("/")[0].split(":")[0].replace(/\.$/, "");
  if (!host || host.length > 253) return null;
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  return host;
}

export function normalizeTeamDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  if (!/^[a-z0-9.-]+$/.test(trimmed) || !trimmed.includes(".")) return null;
  return trimmed;
}

export function normalizeAudience(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 128 || !/^[A-Za-z0-9._-]+$/.test(trimmed)) return null;
  return trimmed;
}
