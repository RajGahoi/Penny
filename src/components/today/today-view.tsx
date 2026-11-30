"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  Inbox,
  ShieldCheck,
  Briefcase,
} from "lucide-react";
import { CardShell } from "@/components/home/card-shell";
import { completeSuggestion, getSuggestions, getToday, snoozeSuggestion } from "@/lib/api";
import { shekels } from "@/lib/money";

export function TodayView() {
  const t = useTranslations("today");
  const locale = useLocale();
  const qc = useQueryClient();
  const todayData = useQuery({ queryKey: ["today"], queryFn: getToday });
  const suggestions = useQuery({ queryKey: ["suggestions"], queryFn: getSuggestions });
  const done = useMutation({
    mutationFn: (key: string) => completeSuggestion(key),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["suggestions"] });
      void qc.invalidateQueries({ queryKey: ["today"] });
    },
  });
  const snooze = useMutation({
    mutationFn: (key: string) => snoozeSuggestion(key),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["suggestions"] });
      void qc.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const next = todayData.data?.nextAction;
  const fallback = suggestions.data?.insights?.[0];
  const action = next
    ? { ...next, key: next.key, href: next.href }
    : fallback
      ? {
          title: fallback.title,
          why: fallback.why,
          confidence: fallback.confidence,
          evidence: fallback.evidence,
          impactIls: fallback.impactIls,
          key: fallback.dedupeKey,
          href: fallback.action?.href ?? null,
        }
      : null;
  const coverage = todayData.data?.coverage ?? suggestions.data?.coverage;
  const inboxCount = todayData.data?.inboxCount ?? 0;
  const businessTasks = todayData.data?.businessTasks ?? [];
  const events = todayData.data?.agenda ?? [];
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      new Date(`${value}T12:00:00`),
    );

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <CardShell label={t("nextAction")} className="h-auto">
          {todayData.isPending && suggestions.isPending ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : action ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-headline font-semibold text-pretty">{action.title}</h3>
                  <p className="mt-1 text-footnote text-pretty text-muted-foreground">
                    {action.why}
                  </p>
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-caption font-medium text-primary">
                  {t("confidence", { pct: Math.round(action.confidence * 100) })}
                </span>
              </div>
              {action.evidence?.[0] && (
                <p className="rounded-xl bg-muted/40 px-3 py-2 text-caption text-muted-foreground">
                  {t("evidence")}: {action.evidence[0].formula ?? action.evidence[0].label}
                  {action.impactIls != null && <> · {shekels(action.impactIls, locale)}</>}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                  disabled={done.isPending}
                  onClick={() => done.mutate(action.key)}
                >
                  <Check className="size-4" aria-hidden />
                  {t("done")}
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent disabled:opacity-60"
                  disabled={snooze.isPending}
                  onClick={() => snooze.mutate(action.key)}
                >
                  <Clock className="size-4" aria-hidden />
                  {t("snooze")}
                </button>
                {action.href && (
                  <Link
                    href={action.href}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-primary hover:bg-accent"
                  >
                    {t("open")}
                    <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noAction")}</p>
          )}
        </CardShell>

        <CardShell
          label={t("calendar")}
          className="h-auto"
          action={
            <Link href="/calendar" className="text-sm font-medium text-primary hover:underline">
              {t("calendarLink")}
            </Link>
          }
        >
          {todayData.isPending ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : events.length ? (
            <ul className="divide-y divide-border/60">
              {events.slice(0, 6).map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{event.title}</p>
                    <p className="text-caption text-muted-foreground">
                      {date(event.date)} · {event.source}
                    </p>
                  </div>
                  {event.amount != null && (
                    <span className="shrink-0 text-sm tabular-nums">
                      {shekels(event.amount, locale)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noEvents")}</p>
          )}
        </CardShell>
      </div>

      <div className="space-y-4">
        <CardShell label={t("coverage")} className="h-auto">
          {coverage ? (
            <div className="space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums">{coverage.score}%</span>
                <ShieldCheck className="size-4 text-primary" aria-hidden />
              </div>
              {coverage.complete ? (
                <p className="text-sm text-muted-foreground">{t("allCovered")}</p>
              ) : (
                <div className="space-y-1">
                  <p className="text-caption text-muted-foreground">{t("missing")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {coverage.missing.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-muted px-2 py-0.5 text-caption text-muted-foreground"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          )}
        </CardShell>

        <CardShell
          label={t("inbox")}
          className="h-auto"
          action={
            <Link href="/inbox" className="text-sm font-medium text-primary hover:underline">
              {t("open")}
            </Link>
          }
        >
          <p className="text-sm text-muted-foreground">{t("inboxCount", { count: inboxCount })}</p>
        </CardShell>

        {businessTasks.length > 0 && (
          <CardShell label={t("businessTasks")} className="h-auto">
            <ul className="space-y-2">
              {businessTasks.slice(0, 3).map((task) => (
                <li key={task.key} className="flex items-start gap-2 text-sm">
                  <Briefcase className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <Link href={task.href} className="min-w-0 hover:underline">
                    <span className="block">{task.title}</span>
                    {task.due && (
                      <span className="block text-caption text-muted-foreground">
                        {date(task.due)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </CardShell>
        )}

        <CardShell label={t("quick")} className="h-auto">
          <div className="grid gap-2">
            <Link
              href="/inbox"
              className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-accent"
            >
              <Inbox className="size-4" aria-hidden />
              {t("inbox")}
            </Link>
            <Link
              href="/calendar"
              className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-accent"
            >
              <CalendarDays className="size-4" aria-hidden />
              {t("calendarLink")}
            </Link>
          </div>
        </CardShell>
      </div>
    </div>
  );
}
