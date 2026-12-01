"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, Download, Percent, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { CardShell } from "@/components/home/card-shell";
import { getBusinessProfile, getBusinessVat, saveBusinessProfile } from "@/lib/api";
import { shekels } from "@/lib/money";
import type { BusinessProfile } from "@/server/db/queries/business-profile";

export function BusinessAutopilot() {
  const t = useTranslations("business");
  const locale = useLocale();
  const qc = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ["business-profile"],
    queryFn: getBusinessProfile,
  });
  const vatQuery = useQuery({
    queryKey: ["business-vat"],
    queryFn: () => getBusinessVat(),
  });
  const [edits, setEdits] = useState<Partial<BusinessProfile>>({});
  const [enabledEdit, setEnabledEdit] = useState<boolean | null>(null);
  const draft = profileQuery.data ? { ...profileQuery.data.profile, ...edits } : null;
  const enabled = enabledEdit ?? profileQuery.data?.enabled ?? false;
  const setEnabled = (value: boolean) => setEnabledEdit(value);
  const setDraft = (next: BusinessProfile) => setEdits(next);

  const save = useMutation({
    mutationFn: () =>
      saveBusinessProfile({
        enabled,
        profile: draft ?? {},
      }),
    onSuccess: () => {
      toast.success(t("saved"));
      setEdits({});
      setEnabledEdit(null);
      void qc.invalidateQueries({ queryKey: ["business-profile"] });
      void qc.invalidateQueries({ queryKey: ["business-vat"] });
      void qc.invalidateQueries({ queryKey: ["suggestions"] });
    },
    onError: (error: Error) => toast.error(error.message || t("saveFailed")),
  });

  const estimate = vatQuery.data?.estimate;
  const money = (n: number) => shekels(Math.round(n), locale);

  if (profileQuery.isPending || !draft)
    return (
      <CardShell label={t("profileTitle")} className="h-auto">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </CardShell>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <CardShell label={t("profileTitle")} className="h-auto lg:col-span-2">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            {t("enable")}
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            {t("mode")}
            <select
              value={draft.mode}
              onChange={(event) =>
                setDraft({ ...draft, mode: event.target.value as BusinessProfile["mode"] })
              }
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="osek_patur">{t("modes.osek_patur")}</option>
              <option value="osek_murshe">{t("modes.osek_murshe")}</option>
              <option value="company">{t("modes.company")}</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            {t("frequency")}
            <select
              value={draft.vatFrequency}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  vatFrequency: event.target.value as BusinessProfile["vatFrequency"],
                })
              }
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="monthly">{t("monthly")}</option>
              <option value="bi_monthly">{t("biMonthly")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.vatRegistered}
              onChange={(event) => setDraft({ ...draft, vatRegistered: event.target.checked })}
            />
            {t("vatRegistered")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.pricesIncludeVat}
              onChange={(event) => setDraft({ ...draft, pricesIncludeVat: event.target.checked })}
            />
            {t("pricesIncludeVat")}
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            {t("reservePct")}
            <input
              type="number"
              min={0}
              max={100}
              value={draft.taxReservePct}
              onChange={(event) =>
                setDraft({ ...draft, taxReservePct: Number(event.target.value) || 0 })
              }
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            {t("fiscalYear")}
            <input
              type="number"
              min={2000}
              max={2100}
              value={draft.fiscalYear}
              onChange={(event) =>
                setDraft({ ...draft, fiscalYear: Number(event.target.value) || 2026 })
              }
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={save.isPending}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {save.isPending ? t("working") : t("save")}
            </button>
            <a
              href={`/api/business/export?format=accountant`}
              download
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent"
            >
              <Download className="size-4" aria-hidden />
              {t("accountantExport")}
            </a>
          </div>
          <p className="text-caption text-muted-foreground sm:col-span-2">{t("profileHint")}</p>
        </form>
      </CardShell>

      <div className="space-y-4">
        <CardShell label={t("vatTitle")} className="h-auto">
          {estimate ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-caption text-muted-foreground">
                <Percent className="size-4" aria-hidden />
                {t("rate", { rate: Math.round(estimate.rate * 100) })} · {estimate.source.year}
              </div>
              <p className="flex items-center justify-between gap-2">
                <span>{t("outputVat")}</span>
                <span className="tabular-nums">{money(estimate.output.vat)}</span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span>{t("inputVat")}</span>
                <span className="tabular-nums">{money(estimate.input.vat)}</span>
              </p>
              <p className="flex items-center justify-between gap-2 border-t border-border pt-2 font-medium">
                <span>{t("payable")}</span>
                <span className="tabular-nums">{money(estimate.payable)}</span>
              </p>
              {estimate.carryForward > 0 && (
                <p className="text-caption text-muted-foreground">
                  {t("carryForward", { amount: money(estimate.carryForward) })}
                </p>
              )}
              <p className="text-caption text-muted-foreground">{estimate.note}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          )}
        </CardShell>

        <CardShell label={t("deadlinesTitle")} className="h-auto">
          {vatQuery.data?.deadlines.length ? (
            <ul className="space-y-2">
              {vatQuery.data.deadlines.slice(0, 5).map((deadline) => (
                <li key={`${deadline.kind}-${deadline.date}`} className="flex gap-2 text-sm">
                  <CalendarClock
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{deadline.label}</span>
                    <span className="block text-caption text-muted-foreground">
                      {deadline.date} · {deadline.year} · {deadline.source}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noDeadlines")}</p>
          )}
        </CardShell>

        <CardShell label={t("manifestTitle")} className="h-auto">
          <p className="flex items-start gap-2 text-caption text-muted-foreground">
            <ReceiptText className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("manifestHint")}
          </p>
        </CardShell>
      </div>
    </div>
  );
}
