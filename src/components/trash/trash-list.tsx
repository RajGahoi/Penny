"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingCard } from "@/components/settings/section-shell";
import { shekels } from "@/lib/money";

interface TrashedTransaction {
  id: number;
  date: string;
  description: string;
  chargedAmount: number;
  chargedCurrency: string | null;
  deletedAt: string;
}

async function loadTrash(): Promise<TrashedTransaction[]> {
  const response = await fetch("/api/trash", { cache: "no-store" });
  if (!response.ok) throw new Error("trash");
  return ((await response.json()) as { transactions?: TrashedTransaction[] }).transactions ?? [];
}

export function TrashList() {
  const t = useTranslations("trash");
  const locale = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["trash"], queryFn: loadTrash });
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(
      new Date(`${value.slice(0, 10)}T12:00:00`),
    );

  async function restore(id: number) {
    const response = await fetch("/api/trash", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "restore", id }),
    });
    if (!response.ok) return toast.error(t("restore"));
    await qc.invalidateQueries({ queryKey: ["trash"] });
    toast.success(t("restored"));
  }

  async function purge() {
    const response = await fetch("/api/trash", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "purge" }),
    });
    if (!response.ok) return toast.error(t("purge"));
    await qc.invalidateQueries({ queryKey: ["trash"] });
    toast.success(t("purged"));
  }

  return (
    <SettingCard
      title={t("title")}
      aside={
        <Button variant="outline" size="sm" onClick={purge} disabled={(q.data?.length ?? 0) === 0}>
          <Trash2 className="size-4" aria-hidden />
          {t("purge")}
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted-foreground">{t("description")}</p>
      <p className="mb-4 text-xs text-muted-foreground">{t("purgeHint")}</p>
      {q.isError ? (
        <p role="alert" className="text-sm">
          {t("empty")}
        </p>
      ) : !q.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : q.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {q.data.map((txn) => (
            <li key={txn.id} className="flex min-h-14 flex-wrap items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{txn.description}</div>
                <div className="text-xs text-muted-foreground">
                  {date(txn.date)} · {t("deletedAt")} {date(txn.deletedAt)}
                </div>
              </div>
              <span className="text-sm font-medium tabular-nums">
                {shekels(txn.chargedAmount, locale)}
              </span>
              <Button variant="outline" size="sm" onClick={() => restore(txn.id)}>
                <RotateCcw className="size-4" aria-hidden />
                {t("restore")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </SettingCard>
  );
}
