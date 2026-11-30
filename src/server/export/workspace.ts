import "server-only";

import { getDb } from "@/server/db";
import { isSafeColumn, quoteIdent } from "@/lib/export-safety";

/**
 * A readable workspace copy, not a backup. Secrets, sessions, credentials and raw AI chats
 * are deliberately absent; binaries (receipts, policy PDFs) stay in the encrypted backup.
 * The allowlist is fixed here so a future table cannot leak into the export by accident.
 */
const TABLES = [
  "workspaces",
  "workspace_members",
  "profiles",
  "workspace_settings",
  "categories",
  "accounts",
  "account_aliases",
  "account_balances",
  "transactions",
  "transaction_tags",
  "transaction_allocations",
  "transaction_links",
  "transaction_tasks",
  "transaction_edit_history",
  "transaction_receipts",
  "import_batches",
  "import_batch_rows",
  "sheet_imports",
  "sheet_import_rows",
  "rules",
  "category_corrections",
  "excluded_merchants",
  "budgets",
  "budget_lines",
  "budget_periods",
  "assets",
  "asset_snapshots",
  "holding_trades",
  "goals",
  "goal_links",
  "goal_rules",
  "planned_items",
  "periodic_expenses",
  "periodic_dismissed",
  "manual_recurring",
  "manual_recurring_txns",
  "commitments",
  "insurance_policies",
  "insurance_documents",
  "pension_connections",
  "pension_reports",
  "credit_scores",
  "net_worth_daily",
  "net_worth_manual",
  "market_watchlist",
  "flow_matches",
  "expense_shares",
  "settle_entries",
  "dismissed_suggestions",
  "insight_state",
  "savings_done",
  "reconcile_dismissed",
  "pip_memory",
  "pip_briefings",
  "pip_feedback",
  "document_inbox",
  "calendar_reminders",
  "decision_log",
] as const;

export interface WorkspaceExport {
  version: 1;
  exportedAt: string;
  workspaceId: number;
  tables: Record<string, Record<string, unknown>[]>;
  omitted: {
    secrets: true;
    credentials: true;
    sessions: true;
    rawAiChats: true;
    binaries: true;
  };
}

export function exportWorkspace(workspaceId: number): WorkspaceExport {
  const db = getDb();
  const tables: Record<string, Record<string, unknown>[]> = {};

  for (const table of TABLES) {
    const columns = (db.pragma(`table_info(${quoteIdent(table)})`) as { name: string }[])
      .map((column) => column.name)
      .filter(isSafeColumn);
    if (columns.length === 0) continue;
    const select = columns.map(quoteIdent).join(", ");
    const hasWorkspaceId = columns.includes("workspace_id");
    const where = table === "workspaces" ? "id = ?" : hasWorkspaceId ? "workspace_id = ?" : null;
    if (!where) continue;
    tables[table] = db
      .prepare(`SELECT ${select} FROM ${quoteIdent(table)} WHERE ${where}`)
      .all(workspaceId) as Record<string, unknown>[];
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    workspaceId,
    tables,
    omitted: {
      secrets: true,
      credentials: true,
      sessions: true,
      rawAiChats: true,
      binaries: true,
    },
  };
}
