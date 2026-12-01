"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { shekels } from "@/lib/money";
import { SettingCard } from "@/components/settings/section-shell";

interface Report {
  history: { date: string; netWorth: number }[];
  drivers: { month: string; change: number; saved: number; market: number }[];
}

async function load(): Promise<Report> {
  const response = await fetch("/api/reports/net-worth-drivers?months=24", { cache: "no-store" });
  if (!response.ok) throw new Error("report");
  return (await response.json()) as Report;
}

export function NetWorthReport({ mode }: { mode: "drivers" | "contributions" }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const q = useQuery({ queryKey: ["report-net-worth-drivers"], queryFn: load });
  const rows = q.data?.drivers ?? [];
  const cumulativeSaved = rows.map((_, index) =>
    rows.slice(0, index + 1).reduce((sum, row) => sum + row.saved, 0),
  );
  const cumulativeMarket = rows.map((_, index) =>
    rows.slice(0, index + 1).reduce((sum, row) => sum + row.market, 0),
  );
  const withCumulative = rows.map((row, index) => ({
    ...row,
    cumulativeSaved: cumulativeSaved[index],
    cumulativeMarket: cumulativeMarket[index],
  }));
  const latest = q.data?.history.at(-1)?.netWorth ?? null;
  return (
    <div className="space-y-5">
      <SettingCard title={mode === "drivers" ? t("netWorthDrivers") : t("contributions")}>
        <p className="mb-4 text-sm text-muted-foreground">
          {mode === "drivers" ? t("netWorthDriversDesc") : t("contributionsDesc")}
        </p>
        {q.isError ? (
          <p role="alert" className="text-sm">
            {t("noData")}
          </p>
        ) : !q.data ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("noData")}
          </p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("noData")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="py-2 text-start font-medium">{t("month")}</th>
                  <th className="py-2 text-end font-medium">{t("change")}</th>
                  <th className="py-2 text-end font-medium">{t("saved")}</th>
                  <th className="py-2 text-end font-medium">{t("market")}</th>
                  {mode === "contributions" && (
                    <th className="py-2 text-end font-medium">{t("cumulative")}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {withCumulative.map((row) => (
                  <tr key={row.month} className="border-t border-border">
                    <td className="py-2 tabular-nums">{row.month}</td>
                    <td className="py-2 text-end tabular-nums">{shekels(row.change, locale)}</td>
                    <td className="py-2 text-end tabular-nums">{shekels(row.saved, locale)}</td>
                    <td className="py-2 text-end tabular-nums">{shekels(row.market, locale)}</td>
                    {mode === "contributions" && (
                      <td className="py-2 text-end tabular-nums">
                        {shekels(row.cumulativeSaved, locale)} /{" "}
                        {shekels(row.cumulativeMarket, locale)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {latest != null && (
          <p className="mt-4 text-sm">
            {t("netWorth")}: <strong className="tabular-nums">{shekels(latest, locale)}</strong>
          </p>
        )}
      </SettingCard>
    </div>
  );
}
