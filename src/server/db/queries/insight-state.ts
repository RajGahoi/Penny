import "server-only";

import { getDb } from "../index";
import type { InsightState, InsightStatus } from "@/lib/insight-lifecycle";

interface Row {
  key: string;
  status: InsightStatus;
  snoozed_until: string | null;
}

export function listInsightState(workspaceId: number): Map<string, InsightState> {
  const rows = getDb()
    .prepare("SELECT key, status, snoozed_until FROM insight_state WHERE workspace_id = ?")
    .all(workspaceId) as Row[];
  return new Map(
    rows.map((row) => [row.key, { status: row.status, snoozedUntil: row.snoozed_until }]),
  );
}

export function setInsightState(
  workspaceId: number,
  key: string,
  status: InsightStatus,
  snoozedUntil: string | null = null,
): void {
  getDb()
    .prepare(
      `INSERT INTO insight_state (workspace_id, key, status, snoozed_until)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(workspace_id, key) DO UPDATE SET
         status = excluded.status,
         snoozed_until = excluded.snoozed_until,
         updated_at = datetime('now')`,
    )
    .run(workspaceId, key, status, snoozedUntil);
}
