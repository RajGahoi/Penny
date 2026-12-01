import "server-only";

import { getDb } from "@/server/db";
import { utcDay } from "@/lib/dates";
import { getAssetHistoryPayload } from "@/server/db/queries/assets";
import { netWorthDrivers, type DriverMonth } from "@/lib/net-worth-drivers";

/** Month-end net worth per asset, carried forward, summed across the portfolio. */
function netWorthHistory(workspaceId: number): { date: string; netWorth: number }[] {
  const { byAsset } = getAssetHistoryPayload(workspaceId);
  const monthEnd = new Map<string, number>();
  for (const points of Object.values(byAsset)) {
    const lastPerMonth = new Map<string, { date: string; value: number }>();
    for (const point of points) {
      const month = point.date.slice(0, 7);
      const prev = lastPerMonth.get(month);
      if (!prev || point.date >= prev.date)
        lastPerMonth.set(month, { date: point.date, value: point.valueIls });
    }
    for (const [month, point] of lastPerMonth)
      monthEnd.set(month, (monthEnd.get(month) ?? 0) + point.value);
  }
  return [...monthEnd.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, netWorth]) => ({ date: `${month}-01`, netWorth }));
}

/** Income minus expense per month, from the same views the app totals use. */
function savedByMonth(workspaceId: number, from: string, to: string): Record<string, number> {
  const income = getDb()
    .prepare(
      `SELECT substr(date, 1, 7) AS month, COALESCE(SUM(cash_amount), 0) AS total
       FROM v_cash_rows WHERE workspace_id = ? AND date >= ? AND date <= ? AND kind = 'income'
       GROUP BY month`,
    )
    .all(workspaceId, from, to) as { month: string; total: number }[];
  const spend = getDb()
    .prepare(
      `SELECT substr(date, 1, 7) AS month, COALESCE(SUM(spend), 0) AS total
       FROM v_spend_rows WHERE workspace_id = ? AND date >= ? AND date <= ? GROUP BY month`,
    )
    .all(workspaceId, from, to) as { month: string; total: number }[];
  const byMonth: Record<string, number> = {};
  for (const row of income) byMonth[row.month] = row.total;
  for (const row of spend) byMonth[row.month] = (byMonth[row.month] ?? 0) - row.total;
  for (const key of Object.keys(byMonth)) byMonth[key] = Math.round(byMonth[key] * 100) / 100;
  return byMonth;
}

export interface NetWorthReport {
  history: { date: string; netWorth: number }[];
  drivers: DriverMonth[];
}

export function netWorthReport(workspaceId: number, today: string, months = 12): NetWorthReport {
  const [year, month] = today.split("-").map(Number);
  const from = utcDay(new Date(Date.UTC(year, month - 1 - (months - 1), 1)));
  const history = netWorthHistory(workspaceId);
  return {
    history,
    drivers: netWorthDrivers(history, savedByMonth(workspaceId, from, today)).slice(-months),
  };
}
