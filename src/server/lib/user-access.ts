import "server-only";

import { ApiError } from "@/server/lib/api-error";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { getDb } from "@/server/db";
export const USER_COOKIE = "penny-user";
export type AppUser = { id: number; name: string; username: string; isAdmin: boolean };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const SCRYPT_COST = 17;
const SCRYPT_MIN = 14;
const SCRYPT_MAX = 17;
const IP_MAX_FAILURES = 10;
const DUMMY_SALT = "00000000000000000000000000000000";
const DUMMY_HASH = "00".repeat(64);
const scryptOptions = (cost: number) => ({
  N: 2 ** cost,
  r: 8,
  p: 1,
  maxmem: 128 * 2 ** cost * 8 * 2,
});
const hashPassword = (password: string, salt: string) =>
  `scrypt$${SCRYPT_COST}$${salt}$${scryptSync(password, salt, 64, scryptOptions(SCRYPT_COST)).toString("hex")}`;
function verifyPassword(password: string, stored: string): boolean {
  let cost = SCRYPT_COST;
  let salt = DUMMY_SALT;
  let hash = DUMMY_HASH;
  const [scheme, costText, storedSalt, storedHash] = stored.split("$");
  if (scheme === "scrypt" && storedSalt && storedHash && Number.isInteger(Number(costText))) {
    const parsed = Number(costText);
    if (parsed >= SCRYPT_MIN && parsed <= SCRYPT_MAX) {
      cost = parsed;
      salt = storedSalt;
      hash = storedHash;
    }
  } else {
    const [legacySalt, legacyHash] = stored.split(":");
    if (legacySalt && legacyHash) {
      cost = SCRYPT_MIN;
      salt = legacySalt;
      hash = legacyHash;
    }
  }
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== 64) return false;
  return timingSafeEqual(scryptSync(password, salt, 64, scryptOptions(cost)), expected);
}

export const accessEnabled = () => !!getDb().prepare("SELECT 1 FROM app_users LIMIT 1").get();
function cookieToken(request: Request) {
  return (
    request.headers
      .get("cookie")
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(USER_COOKIE + "="))
      ?.slice(USER_COOKIE.length + 1) ?? null
  );
}
export function clientIp(request: Request): string {
  const direct = request.headers.get("cf-connecting-ip")?.trim();
  if (direct) return direct.slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 64);
  return "local";
}
export function currentUser(request: Request): AppUser | null {
  const token = cookieToken(request);
  if (!token) return null;
  const row = getDb()
    .prepare(
      "SELECT u.id,u.name,u.username,u.is_admin AS isAdmin FROM user_sessions s JOIN app_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now') AND u.disabled=0",
    )
    .get(digest(token)) as AppUser | undefined;
  return row ? { ...row, isAdmin: !!row.isAdmin } : null;
}
export function membership(user: AppUser, ws: number): "viewer" | "editor" | null {
  if (user.isAdmin) return "editor";
  return (
    (
      getDb()
        .prepare("SELECT role FROM workspace_members WHERE user_id=? AND workspace_id=?")
        .get(user.id, ws) as { role: "viewer" | "editor" } | undefined
    )?.role ?? null
  );
}
export function defaultWorkspace(user: AppUser) {
  return (
    (
      getDb()
        .prepare(
          user.isAdmin
            ? "SELECT id FROM workspaces ORDER BY id LIMIT 1"
            : "SELECT workspace_id AS id FROM workspace_members WHERE user_id=? ORDER BY workspace_id LIMIT 1",
        )
        .get(...(user.isAdmin ? [] : [user.id])) as { id: number } | undefined
    )?.id ?? null
  );
}
export function createUser(name: unknown, username: unknown, password: unknown, admin = false) {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 60 ||
    typeof username !== "string" ||
    !/^[a-zA-Z0-9_.-]{3,50}$/.test(username) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 200
  )
    throw new ApiError(
      "Use a name, a 3–50 character username and a password of at least 12 characters",
      400,
    );
  const salt = randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);
  return Number(
    getDb()
      .prepare("INSERT INTO app_users(name,username,password_hash,is_admin) VALUES (?,?,?,?)")
      .run(name.trim(), username.toLowerCase(), passwordHash, admin ? 1 : 0).lastInsertRowid,
  );
}
export interface SessionMeta {
  ip?: string;
  userAgent?: string;
}

export function newSession(userId: number, meta: SessionMeta = {}) {
  const token = randomBytes(32).toString("hex");
  getDb()
    .prepare(
      "INSERT INTO user_sessions(token_hash,user_id,expires_at,created_at,last_seen_at,user_agent,ip) VALUES (?,?,datetime('now','+7 days'),datetime('now'),datetime('now'),?,?)",
    )
    .run(
      digest(token),
      userId,
      meta.userAgent?.slice(0, 300) ?? null,
      meta.ip?.slice(0, 80) ?? null,
    );
  return token;
}
export function loginUser(
  username: unknown,
  password: unknown,
  ip = "local",
  meta: Omit<SessionMeta, "ip"> = {},
) {
  if (
    typeof username !== "string" ||
    username.length > 50 ||
    typeof password !== "string" ||
    password.length > 200
  )
    throw new ApiError("Invalid credentials", 401);
  const db = getDb(),
    key = username.toLowerCase(),
    ipKey = ip.trim().slice(0, 64) || "local",
    now = Date.now(),
    attempt = db
      .prepare("SELECT failures,blocked_until FROM access_attempts WHERE username=?")
      .get(key) as { failures: number; blocked_until: number } | undefined,
    ipAttempt = db
      .prepare("SELECT failures,blocked_until FROM access_ip_attempts WHERE ip=?")
      .get(ipKey) as { failures: number; blocked_until: number } | undefined;
  if (attempt && attempt.blocked_until > now) throw new ApiError("Wait before trying again", 429);
  if (ipAttempt && ipAttempt.blocked_until > now)
    throw new ApiError("Wait before trying again", 429);
  const user = db
    .prepare("SELECT id,password_hash FROM app_users WHERE username=? AND disabled=0")
    .get(username.toLowerCase()) as { id: number; password_hash: string } | undefined;
  const stored = user?.password_hash ?? `scrypt$${SCRYPT_COST}$${DUMMY_SALT}$${DUMMY_HASH}`;
  const valid = verifyPassword(password, stored);
  if (!user || !valid) {
    const failures =
      (attempt && attempt.blocked_until > 0 && attempt.blocked_until <= now
        ? 0
        : (attempt?.failures ?? 0)) + 1;
    const ipFailures =
      (ipAttempt && ipAttempt.blocked_until > 0 && ipAttempt.blocked_until <= now
        ? 0
        : (ipAttempt?.failures ?? 0)) + 1;
    db.prepare(
      "INSERT INTO access_attempts(username,failures,blocked_until) VALUES (?,?,?) ON CONFLICT(username) DO UPDATE SET failures=excluded.failures,blocked_until=excluded.blocked_until",
    ).run(key, failures, failures >= 5 ? now + 15 * 60 * 1000 : 0);
    db.prepare(
      "INSERT INTO access_ip_attempts(ip,failures,blocked_until) VALUES (?,?,?) ON CONFLICT(ip) DO UPDATE SET failures=excluded.failures,blocked_until=excluded.blocked_until",
    ).run(ipKey, ipFailures, ipFailures >= IP_MAX_FAILURES ? now + 15 * 60 * 1000 : 0);
    throw new ApiError("Invalid credentials", 401);
  }
  db.prepare("DELETE FROM access_attempts WHERE username=?").run(key);
  // A good login is the only moment the plaintext is available to move a legacy hash to the new cost.
  // The conditional update never overwrites a concurrent password change; a failure leaves login valid.
  if (!stored.startsWith(`scrypt$${SCRYPT_COST}$`))
    db.prepare("UPDATE app_users SET password_hash=? WHERE id=?").run(
      hashPassword(password, randomBytes(16).toString("hex")),
      user.id,
    );
  return newSession(user.id, { ...meta, ip });
}
export function endUserSession(request: Request) {
  const token = cookieToken(request);
  if (token) getDb().prepare("DELETE FROM user_sessions WHERE token_hash=?").run(digest(token));
}
/** Fail closed for every API not explicitly supported for household members. */
export function allowedMemberRoute(path: string, method: string, role: "viewer" | "editor") {
  if (
    /^\/api\/access(\/|$)/.test(path) ||
    (path === "/api/workspaces" && method === "GET") ||
    path === "/api/preferences"
  )
    return true;
  if (/^\/api\/pip(\/|$)/.test(path)) {
    if (path === "/api/pip/data" && method === "DELETE") return false;
    // Viewers may read and ask; consent, memory, threads etc. are writes for editors.
    return method === "GET" || role === "editor" || (path === "/api/pip/chat" && method === "POST");
  }
  const reads =
    /^\/api\/(home|summary|cash-ahead|balance-forecast|control|plan|assets|fi|overview|recap|resilience|wellbeing|suggestions|insights|periodic|budgets|categories|transactions|trash|payees|reconciliation|reports|alerts|trackers|insurance|planned|notifications|pivot|calendar|today|inbox|business\/(profile|vat))(\/|$)/;
  // Folder import is a server-wide setting that writes into the first workspace: admin only.
  if (path === "/api/import/folder") return method === "GET";
  if (/^\/api\/import(\/|$)/.test(path)) return method === "GET" || role === "editor";
  if (method === "GET") return reads.test(path);
  if (role !== "editor") return false;
  return /^\/api\/(control|plan|periodic|budgets|categories|transactions|trash|payees|reconciliation|reports|alerts|trackers|insurance|planned|calendar|inbox|business\/(profile|vat))(\/|$)/.test(
    path,
  );
}

export interface UserSessionView {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  userAgent: string | null;
  ip: string | null;
  current: boolean;
}

/** The current sign-in's own devices; never another user's sessions. */
export function listUserSessions(request: Request, user: AppUser): UserSessionView[] {
  const current = digest(cookieToken(request) ?? "");
  const rows = getDb()
    .prepare(
      `SELECT token_hash AS id, created_at AS createdAt, last_seen_at AS lastSeenAt,
              expires_at AS expiresAt, user_agent AS userAgent, ip
       FROM user_sessions WHERE user_id = ? AND expires_at > datetime('now')
       ORDER BY COALESCE(last_seen_at, created_at) DESC`,
    )
    .all(user.id) as Omit<UserSessionView, "current">[];
  return rows.map((row) => ({ ...row, current: row.id === current }));
}

/** Immediate revocation: the cookie stops verifying on the next request. */
export function revokeUserSession(
  request: Request,
  user: AppUser,
  id: string,
): { removed: boolean; wasCurrent: boolean } {
  if (!/^[0-9a-f]{64}$/.test(id)) return { removed: false, wasCurrent: false };
  const current = digest(cookieToken(request) ?? "");
  const removed =
    getDb()
      .prepare("DELETE FROM user_sessions WHERE token_hash = ? AND user_id = ?")
      .run(id, user.id).changes > 0;
  return { removed, wasCurrent: removed && id === current };
}

export function revokeOtherSessions(request: Request, user: AppUser): number {
  const current = digest(cookieToken(request) ?? "");
  return getDb()
    .prepare("DELETE FROM user_sessions WHERE user_id = ? AND token_hash <> ?")
    .run(user.id, current).changes;
}
