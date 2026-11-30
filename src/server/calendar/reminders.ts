import "server-only";

import { getDb } from "@/server/db";
import { ApiError } from "@/server/lib/api-error";

export interface ReminderInput {
  title: string;
  date: string;
  endDate?: string | null;
  kind?: "custom" | "deadline" | "renewal" | "bill" | "goal" | "document";
  notes?: string | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["custom", "deadline", "renewal", "bill", "goal", "document"] as const;

const validDay = (value: unknown): value is string => {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

export function addReminder(workspaceId: number, input: ReminderInput): number {
  if (!validDay(input.date)) throw new ApiError("date must be YYYY-MM-DD", 400, "badDate");
  if (input.endDate && !validDay(input.endDate))
    throw new ApiError("endDate must be YYYY-MM-DD", 400, "badDate");
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new ApiError("title is required", 400, "badTitle");
  const kind = KINDS.includes(input.kind ?? "custom") ? (input.kind ?? "custom") : "custom";
  return Number(
    getDb()
      .prepare(
        `INSERT INTO calendar_reminders (workspace_id, title, date, end_date, kind, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(workspaceId, title, input.date, input.endDate ?? null, kind, input.notes ?? null)
      .lastInsertRowid,
  );
}

export function deleteReminder(workspaceId: number, id: number): boolean {
  return (
    getDb()
      .prepare("DELETE FROM calendar_reminders WHERE workspace_id = ? AND id = ?")
      .run(workspaceId, id).changes > 0
  );
}
