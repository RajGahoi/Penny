"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { getSummary } from "@/lib/api";
import { shekels } from "@/lib/money";
import { israelToday } from "@/lib/dates";
import { SettingCard } from "@/components/settings/section-shell";
import { ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { cashFlowSankey } from "@/lib/sankey";

function currentMonthRange(): { from: string; to: string } {
  const today = israelToday();
  const [year, month] = today.split("-").map(Number);
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from, to: `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}` };
}

export function CashFlowReport() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const range = currentMonthRange();
  const q = useQuery({
    queryKey: ["report-cash-flow", range.from],
    queryFn: () => getSummary({ ...range, months: 12 }),
  });
  const income = q.data?.income ?? 0;
  const spend = q.data?.periodTotal ?? 0;
  const rate = income > 0 ? Math.round(((income - spend) / income) * 100) : null;
  const sankey = cashFlowSankey(
    income,
    (q.data?.categoryBreakdown ?? []).map((category) => ({
      name: category.name,
      amount: category.amount,
    })),
  );
  const palette = [
    "#3b82f6",
    "#ef4444",
    "#f97316",
    "#22c55e",
    "#a855f7",
    "#eab308",
    "#14b8a6",
    "#ec4899",
  ];
  const sankeyData = {
    nodes: sankey.nodes.map((node, index) => ({
      name: node.name === "income" ? t("income") : node.name === "saved" ? t("saved") : node.name,
      fill: palette[index % palette.length],
    })),
    links: sankey.links,
  };
  return (
    <div className="space-y-5">
      <SettingCard title={t("cashFlow")}>
        <p className="mb-4 text-sm text-muted-foreground">{t("cashFlowDesc")}</p>
        {q.isError ? (
          <p role="alert" className="text-sm">
            {t("noData")}
          </p>
        ) : !q.data ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("noData")}
          </p>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border p-3">
              <dt className="text-xs text-muted-foreground">{t("income")}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{shekels(income, locale)}</dd>
            </div>
            <div className="rounded-xl border border-border p-3">
              <dt className="text-xs text-muted-foreground">{t("spend")}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{shekels(spend, locale)}</dd>
            </div>
            <div className="rounded-xl border border-border p-3">
              <dt className="text-xs text-muted-foreground">{t("savingsRate")}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">
                {rate == null ? "—" : `${rate}%`}
              </dd>
            </div>
          </dl>
        )}
      </SettingCard>
      {sankeyData.links.length > 0 && (
        <SettingCard title={t("cashFlow")}>
          <div className="h-72 w-full" aria-label={t("cashFlow")}>
            <ResponsiveContainer width="100%" height="100%">
              <Sankey
                data={sankeyData}
                nodePadding={24}
                margin={{ top: 8, right: 8, bottom: 8, left: 8 }}
                link={{ stroke: "var(--border)" }}
                node={{ fill: "var(--primary)" }}
              >
                <Tooltip />
              </Sankey>
            </ResponsiveContainer>
          </div>
        </SettingCard>
      )}
      <SettingCard title={t("trends")}>
        {(q.data?.monthlySpend ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noData")}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t("month")}</th>
                <th className="py-2 text-end font-medium">{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              {q.data!.monthlySpend.map((month) => (
                <tr key={month.month} className="border-t border-border">
                  <td className="py-2 tabular-nums">{month.month}</td>
                  <td className="py-2 text-end tabular-nums">{shekels(month.amount, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SettingCard>
    </div>
  );
}
