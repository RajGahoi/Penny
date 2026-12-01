"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { getSummary } from "@/lib/api";
import { shekels } from "@/lib/money";
import { israelToday } from "@/lib/dates";
import { SettingCard } from "@/components/settings/section-shell";

function currentMonthRange(): { from: string; to: string } {
  const today = israelToday();
  const [year, month] = today.split("-").map(Number);
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from, to: `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}` };
}

export function TrendsReport() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const range = currentMonthRange();
  const q = useQuery({
    queryKey: ["report-trends", range.from],
    queryFn: () => getSummary({ ...range, months: 24 }),
  });
  const months = q.data?.monthlySpend ?? [];
  const byMonth = new Map(months.map((month) => [month.month, month.amount]));
  const runningTotals = months.map((_, index) =>
    months.slice(0, index + 1).reduce((sum, month) => sum + month.amount, 0),
  );
  const rows = months.map((month, index) => {
    const [year, monthNumber] = month.month.split("-");
    const previous = byMonth.get(`${Number(year) - 1}-${monthNumber}`) ?? null;
    return {
      ...month,
      previous,
      yoy: previous == null ? null : month.amount - previous,
      running: runningTotals[index],
    };
  });
  return (
    <div className="space-y-5">
      <SettingCard title={t("trends")}>
        <p className="mb-4 text-sm text-muted-foreground">{t("trendsDesc")}</p>
        {q.isError ? (
          <p role="alert" className="text-sm">
            {t("noData")}
          </p>
        ) : !q.data ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("noData")}
          </p>
        ) : months.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("noData")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="py-2 text-start font-medium">{t("month")}</th>
                  <th className="py-2 text-end font-medium">{t("amount")}</th>
                  <th className="py-2 text-end font-medium">{t("yoy")}</th>
                  <th className="py-2 text-end font-medium">{t("runningTotal")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.month} className="border-t border-border">
                    <td className="py-2 tabular-nums">{row.month}</td>
                    <td className="py-2 text-end tabular-nums">{shekels(row.amount, locale)}</td>
                    <td className="py-2 text-end tabular-nums">
                      {row.yoy == null ? "—" : shekels(row.yoy, locale)}
                    </td>
                    <td className="py-2 text-end tabular-nums">{shekels(row.running, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SettingCard>
      <SettingCard title={t("category")}>
        {(q.data?.categoryBreakdown ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noData")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {q.data!.categoryBreakdown.map((category) => (
              <li key={category.categoryId} className="flex items-center gap-3 py-2 text-sm">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: category.color }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{category.name}</span>
                <span className="tabular-nums">{shekels(category.amount, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </SettingCard>
    </div>
  );
}
