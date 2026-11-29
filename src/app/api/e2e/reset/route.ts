import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { handle } from "@/server/lib/api-error";
import { isAllowedHost } from "@/lib/host-guard";

/**
 * Test-only reset for Playwright. It exists only when PENNY_E2E=1 and the request addresses
 * loopback, so a production build answers 404 and a hostile Host header answers 403 before any
 * database work. The auth tables, workspaces and settings survive, so the E2E owner stays signed
 * in; every household data table is emptied.
 */
const KEEP = new Set([
  "app_users",
  "user_sessions",
  "access_attempts",
  "workspaces",
  "workspace_members",
  "settings",
  "profiles",
  "profile_photos",
  "_migrations",
  "schema_migrations",
]);

export const POST = handle("e2e/reset", async (request: Request) => {
  if (process.env.PENNY_E2E !== "1" || process.env.VERCEL) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!isAllowedHost(request.headers.get("host"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const tables = (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[]
  ).map((row) => row.name);
  const cleared = tables.filter((name) => !KEEP.has(name));

  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      for (const name of cleared) {
        db.prepare(`DELETE FROM "${name.replace(/"/g, '""')}"`).run();
      }
      const hasSequence = db
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'")
        .get();
      if (hasSequence) db.prepare("DELETE FROM sqlite_sequence").run();
    })();
  } finally {
    db.pragma("foreign_keys = ON");
  }

  return NextResponse.json({ ok: true, cleared: cleared.length });
});
