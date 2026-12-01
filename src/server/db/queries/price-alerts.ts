import "server-only";

import { getDb } from "@/server/db";

export interface PriceAlert {
  id: number;
  symbol: string;
  direction: "above" | "below";
  price: number;
  active: boolean;
  triggeredAt: string | null;
  createdAt: string;
}

interface PriceAlertRow extends Omit<PriceAlert, "active"> {
  active: number;
}

const COLUMNS = `id, symbol, direction, price, active, triggered_at AS triggeredAt,
  created_at AS createdAt`;

const toAlert = (row: PriceAlertRow): PriceAlert => ({ ...row, active: row.active === 1 });

export function listPriceAlerts(workspaceId: number): PriceAlert[] {
  const rows = getDb()
    .prepare(
      `SELECT ${COLUMNS} FROM price_alerts WHERE workspace_id = ? ORDER BY active DESC, symbol`,
    )
    .all(workspaceId) as PriceAlertRow[];
  return rows.map(toAlert);
}

export function createPriceAlert(
  workspaceId: number,
  symbol: string,
  direction: "above" | "below",
  price: number,
): PriceAlert | null {
  const clean = symbol.trim().toUpperCase();
  if (!/^[A-Z0-9.^=-]{1,20}$/.test(clean) || !Number.isFinite(price) || price <= 0) return null;
  if (direction !== "above" && direction !== "below") return null;
  getDb()
    .prepare(
      `INSERT INTO price_alerts (workspace_id, symbol, direction, price)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(workspace_id, symbol, direction, price) DO UPDATE SET
         active = 1, triggered_at = NULL`,
    )
    .run(workspaceId, clean, direction, price);
  const row = getDb()
    .prepare(
      `SELECT ${COLUMNS} FROM price_alerts
       WHERE workspace_id = ? AND symbol = ? AND direction = ? AND price = ?`,
    )
    .get(workspaceId, clean, direction, price) as PriceAlertRow | undefined;
  return row ? toAlert(row) : null;
}

export function deletePriceAlert(workspaceId: number, id: number): boolean {
  return (
    getDb()
      .prepare("DELETE FROM price_alerts WHERE workspace_id = ? AND id = ?")
      .run(workspaceId, id).changes > 0
  );
}

/** Marks every active threshold the current quote has crossed; returns the newly triggered rows. */
export function evaluatePriceAlerts(
  workspaceId: number,
  quotes: Map<string, { price: number } | null>,
): PriceAlert[] {
  const active = listPriceAlerts(workspaceId).filter((alert) => alert.active);
  const triggered: PriceAlert[] = [];
  for (const alert of active) {
    const quote = quotes.get(alert.symbol.toUpperCase());
    if (!quote || !Number.isFinite(quote.price)) continue;
    if (
      (alert.direction === "above" && quote.price >= alert.price) ||
      (alert.direction === "below" && quote.price <= alert.price)
    ) {
      getDb()
        .prepare("UPDATE price_alerts SET active = 0, triggered_at = datetime('now') WHERE id = ?")
        .run(alert.id);
      triggered.push({ ...alert, active: false, triggeredAt: new Date().toISOString() });
    }
  }
  return triggered;
}
