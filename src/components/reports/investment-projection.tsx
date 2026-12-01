"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { projectPortfolio } from "@/lib/investment-projection";
import { shekels } from "@/lib/money";
import { Input } from "@/components/ui/input";
import { SettingCard } from "@/components/settings/section-shell";

export function InvestmentProjection() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const [currentValue, setCurrentValue] = useState(100000);
  const [monthlyContribution, setMonthlyContribution] = useState(2000);
  const [annualReturnPct, setAnnualReturnPct] = useState(7);
  const [years, setYears] = useState(20);
  const result = projectPortfolio({ currentValue, monthlyContribution, annualReturnPct, years });
  const number = (value: string) => Number(value.replace(/[^\d.-]/g, "")) || 0;
  return (
    <SettingCard title={t("investmentProjection")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("investmentProjectionDesc")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-muted-foreground">
          {t("currentValue")}
          <Input
            className="mt-1"
            inputMode="decimal"
            value={currentValue}
            onChange={(e) => setCurrentValue(number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          {t("monthlyContribution")}
          <Input
            className="mt-1"
            inputMode="decimal"
            value={monthlyContribution}
            onChange={(e) => setMonthlyContribution(number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          {t("expectedReturn")}
          <Input
            className="mt-1"
            inputMode="decimal"
            value={annualReturnPct}
            onChange={(e) => setAnnualReturnPct(number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          {t("years")}
          <Input
            className="mt-1"
            inputMode="numeric"
            value={years}
            onChange={(e) => setYears(number(e.target.value))}
          />
        </label>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border p-3">
          <dt className="text-xs text-muted-foreground">{t("projected")}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">
            {shekels(result.finalValue, locale)}
          </dd>
        </div>
        <div className="rounded-xl border border-border p-3">
          <dt className="text-xs text-muted-foreground">{t("contributed")}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">
            {shekels(result.contributed, locale)}
          </dd>
        </div>
        <div className="rounded-xl border border-border p-3">
          <dt className="text-xs text-muted-foreground">{t("growth")}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">
            {shekels(result.growth, locale)}
          </dd>
        </div>
      </dl>
    </SettingCard>
  );
}
