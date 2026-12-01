"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { getAssets } from "@/lib/api";
import { amortizationSchedule } from "@/lib/loans";
import { shekels } from "@/lib/money";
import { SettingCard } from "@/components/settings/section-shell";

const LOAN_TYPES = new Set(["mortgage", "loan", "other_liability"]);

export function LoanSchedule() {
  const t = useTranslations("loanSchedule");
  const locale = useLocale();
  const q = useQuery({ queryKey: ["assets"], queryFn: getAssets });
  const loans = (q.data?.assets ?? [])
    .filter((asset) => LOAN_TYPES.has(asset.type))
    .map((asset) => ({
      id: asset.id,
      name: asset.name,
      balance: Math.abs(asset.valueIls ?? 0),
      rate: asset.interestRate ?? 0,
      payment: asset.monthlyPayment ?? 0,
      schedule: amortizationSchedule(
        Math.abs(asset.valueIls ?? 0),
        asset.interestRate ?? 0,
        asset.monthlyPayment ?? 0,
      ),
    }));

  return (
    <div className="space-y-4">
      <Link
        href="/loans"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("back")}
      </Link>
      {q.isError ? (
        <p role="alert" className="text-sm">
          {t("empty")}
        </p>
      ) : !q.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : loans.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        loans.map((loan) => (
          <SettingCard
            key={loan.id}
            title={`${loan.name} - ${t("balance")} ${shekels(loan.balance, locale)}`}
          >
            <p className="mb-3 text-xs text-muted-foreground">
              {t("terms", { rate: loan.rate, payment: shekels(loan.payment, locale) })}
            </p>
            {loan.schedule.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noSchedule")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground">
                      <th className="py-2 text-start font-medium">{t("year")}</th>
                      <th className="py-2 text-end font-medium">{t("interest")}</th>
                      <th className="py-2 text-end font-medium">{t("principal")}</th>
                      <th className="py-2 text-end font-medium">{t("balance")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loan.schedule.map((row) => (
                      <tr key={row.year} className="border-t border-border">
                        <td className="py-2">{row.year}</td>
                        <td className="py-2 text-end tabular-nums">
                          {shekels(row.interest, locale)}
                        </td>
                        <td className="py-2 text-end tabular-nums">
                          {shekels(row.principal, locale)}
                        </td>
                        <td className="py-2 text-end tabular-nums">
                          {shekels(row.balance, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SettingCard>
        ))
      )}
    </div>
  );
}
