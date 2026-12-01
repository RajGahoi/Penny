"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingCard } from "@/components/settings/section-shell";
import { shekels } from "@/lib/money";

interface Item {
  key: string;
  provider: string;
  accountNumber: string;
  currency: string;
  balance: number;
  asOf: string;
  drift: number;
  transactions: { id: number; date: string; description: string; amount: number; status: string }[];
}

async function load(): Promise<Item[]> {
  const response = await fetch("/api/reconciliation", { cache: "no-store" });
  if (!response.ok) throw new Error("reconciliation");
  return ((await response.json()) as { items?: Item[] }).items ?? [];
}

export function ReconciliationList() {
  const t = useTranslations("reconciliation");
  const locale = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["reconciliation"], queryFn: load });
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(
      new Date(`${value.slice(0, 10)}T12:00:00`),
    );

  async function dismiss(key: string) {
    const response = await fetch("/api/reconciliation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) return toast.error(t("dismiss"));
    await qc.invalidateQueries({ queryKey: ["reconciliation"] });
    toast.success(t("dismiss"));
  }

  if (q.isError)
    return (
      <p role="alert" className="text-sm">
        {t("empty")}
      </p>
    );
  if (!q.data)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t("empty")}
      </p>
    );
  if (q.data.length === 0)
    return (
      <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <CheckCircle2 className="size-5" aria-hidden />
        {t("empty")}
      </p>
    );
  return (
    <div className="space-y-4">
      {q.data.map((item) => (
        <SettingCard
          key={item.key}
          title={`${item.provider} - ${item.accountNumber}`}
          aside={
            <Button variant="outline" size="sm" onClick={() => dismiss(item.key)}>
              {t("dismiss")}
            </Button>
          }
        >
          <p className="mb-3 text-sm text-muted-foreground">{t("description")}</p>
          <dl className="mb-4 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">{t("drift")}</dt>
              <dd className="font-semibold tabular-nums">{shekels(item.drift, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("asOf")}</dt>
              <dd className="tabular-nums">{date(item.asOf)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{item.currency}</dt>
              <dd className="font-semibold tabular-nums">{shekels(item.balance, locale)}</dd>
            </div>
          </dl>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("transactions")}
          </h3>
          {item.transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {item.transactions.map((txn) => (
                <li key={txn.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-24 shrink-0 text-xs text-muted-foreground">
                    {date(txn.date)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{txn.description}</span>
                  <span className="tabular-nums">{shekels(txn.amount, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </SettingCard>
      ))}
    </div>
  );
}
