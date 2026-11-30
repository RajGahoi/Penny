"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarPlus, ChevronLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CardShell } from "@/components/home/card-shell";
import { addCalendarReminder, deleteCalendarReminder, getCalendar } from "@/lib/api";
import { addDays, israelToday } from "@/lib/dates";
import { shekels } from "@/lib/money";

const today = () => israelToday();

export function CalendarView() {
  const t = useTranslations("calendarPage");
  const locale = useLocale();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today());
  const calendar = useQuery({
    queryKey: ["calendar", "page"],
    queryFn: () => getCalendar(today(), addDays(today(), 120)),
  });
  const add = useMutation({
    mutationFn: () => addCalendarReminder({ title, date }),
    onSuccess: () => {
      setTitle("");
      toast.success(t("added"));
      void qc.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (error: Error) => toast.error(error.message || t("failed")),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteCalendarReminder(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["calendar"] }),
    onError: (error: Error) => toast.error(error.message || t("failed")),
  });

  const events = calendar.data?.events ?? [];
  const byMonth = new Map<string, typeof events>();
  for (const event of events) {
    const key = event.date.slice(0, 7);
    const list = byMonth.get(key) ?? [];
    list.push(event);
    byMonth.set(key, list);
  }
  const monthLabel = (key: string) =>
    new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
      new Date(`${key}-01T12:00:00`),
    );
  const dayLabel = (value: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      new Date(`${value}T12:00:00`),
    );

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2">
        <CardShell label={t("title")} className="h-auto">
          {calendar.isPending ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : events.length ? (
            <div className="space-y-5">
              {[...byMonth.entries()].map(([key, list]) => (
                <section key={key} className="space-y-2">
                  <h3 className="text-sm font-semibold">{monthLabel(key)}</h3>
                  <ul className="divide-y divide-border/60 rounded-xl border border-border">
                    {list.map((event) => (
                      <li key={event.id} className="flex items-center gap-3 px-3 py-2.5">
                        <span className="w-14 shrink-0 text-caption tabular-nums text-muted-foreground">
                          {dayLabel(event.date)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{event.title}</p>
                          <p className="text-caption text-muted-foreground">
                            {t(`kinds.${event.kind}`)} · {event.source}
                            {event.endDate ? ` · ${t("until", { date: event.endDate })}` : ""}
                          </p>
                        </div>
                        {event.amount != null && (
                          <span className="shrink-0 text-sm tabular-nums">
                            {shekels(event.amount, locale)}
                          </span>
                        )}
                        {event.source === "calendar_reminders" && event.sourceId != null && (
                          <button
                            type="button"
                            aria-label={t("delete")}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
                            onClick={() => remove.mutate(event.sourceId!)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        )}
                        {event.href && (
                          <Link
                            href={event.href}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
                            aria-label={t("open")}
                          >
                            <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          )}
        </CardShell>
      </div>

      <CardShell label={t("add")} className="h-auto">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim()) add.mutate();
          }}
        >
          <label className="block space-y-1.5 text-sm font-medium">
            {t("what")}
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              placeholder={t("placeholder")}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            {t("when")}
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={!title.trim() || add.isPending}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            <CalendarPlus className="size-4" aria-hidden />
            {add.isPending ? t("working") : t("add")}
          </button>
          <p className="text-caption text-muted-foreground">{t("note")}</p>
        </form>
      </CardShell>
    </div>
  );
}
