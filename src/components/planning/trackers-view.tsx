"use client";

import { addDays, israelToday } from "@/lib/dates";
import Link from "next/link";
import { useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Target, Trash2 } from "lucide-react";
import { getCategories, getSummary } from "@/lib/api";
import { randomId } from "@/lib/random-id";
import { loadPreference, storePreference } from "@/lib/preference-sync";
import { parseTrackers, trackerStatus, type Tracker } from "@/lib/trackers";
import { shekels } from "@/lib/money";
import { translateCategoryName } from "@/lib/i18n-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const today = () => israelToday();
const plusDays = addDays;

/** Trackers: chosen categories over a date range against a limit, saved per profile. */
export function TrackersView() {
  const t = useTranslations("trackers");
  const tCat = useTranslations("categoriesSeeded");
  const locale = useLocale();
  const qc = useQueryClient();
  const pref = useQuery({
    queryKey: ["preference", "trackers"],
    queryFn: () => loadPreference("trackers"),
  });
  const trackers = parseTrackers(pref.data);
  const cats = useQuery({
    queryKey: ["categories", "expense"],
    queryFn: () => getCategories("expense"),
  });
  const summaries = useQueries({
    queries: trackers.map((x) => ({
      queryKey: ["summary", x.from, x.to],
      queryFn: () => getSummary({ from: x.from, to: x.to }),
    })),
  });
  const spendQueries = useQueries({
    queries: trackers.map((x) => ({
      queryKey: ["tracker-spend", x.dimension, x.target, x.from, x.to],
      enabled: !!x.dimension && x.dimension !== "category" && !!x.target,
      queryFn: async () => {
        const params = new URLSearchParams({
          dimension: x.dimension ?? "category",
          target: x.target ?? "",
          from: x.from,
          to: x.to,
        });
        const response = await fetch(`/api/trackers/spend?${params}`, { cache: "no-store" });
        if (!response.ok) throw new Error("tracker spend");
        return (await response.json()) as { spent: number };
      },
    })),
  });
  const [draft, setDraft] = useState<Tracker | null>(null);
  const now = today();
  const money = (n: number) => shekels(Math.round(n), locale);
  const date = (d: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      new Date(`${d}T12:00:00`),
    );
  const catName = (id: number) => {
    const c = cats.data?.find((x) => x.id === id);
    return c ? translateCategoryName(c.name, tCat) : "";
  };

  function save(next: Tracker[]) {
    qc.setQueryData(["preference", "trackers"], next);
    return storePreference("trackers", next).catch(() => toast.error(t("saveFailed")));
  }

  const parents = (cats.data ?? []).filter((c) => c.parentId == null);
  const childrenOf = (id: number) => (cats.data ?? []).filter((c) => c.parentId === id);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!draft && (
          <Button
            onClick={() =>
              setDraft({
                id: randomId(),
                name: "",
                categoryIds: [],
                from: now,
                to: plusDays(now, 29),
                limit: 0,
              })
            }
          >
            <Plus aria-hidden />
            {t("new")}
          </Button>
        )}
      </div>

      {draft && (
        <form
          className="space-y-4 rounded-2xl border border-border bg-card p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save([...trackers, { ...draft, name: draft.name.trim() }]).then(() =>
              setDraft(null),
            );
          }}
        >
          <h2 className="text-[15px] font-semibold">{t("new")}</h2>
          <label className="block space-y-1.5 text-sm font-medium">
            {t("name")}
            <Input
              required
              maxLength={40}
              value={draft.name}
              placeholder={t("namePlaceholder")}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm font-medium sm:col-span-1">
              {t("dimension")}
              <select
                className="min-h-11 w-full rounded-lg border border-border bg-card px-2 text-sm"
                value={draft.dimension ?? "category"}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    dimension: e.target.value as Tracker["dimension"],
                  })
                }
              >
                <option value="category">{t("dimCategory")}</option>
                <option value="tag">{t("dimTag")}</option>
                <option value="account">{t("dimAccount")}</option>
                <option value="payee">{t("dimPayee")}</option>
              </select>
            </label>
            {(draft.dimension ?? "category") !== "category" && (
              <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                {t("target")}
                <Input
                  required
                  value={draft.target ?? ""}
                  placeholder={t("targetPlaceholder")}
                  onChange={(e) => setDraft({ ...draft, target: e.target.value })}
                />
              </label>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm font-medium">
              {t("from")}
              <Input
                type="date"
                dir="ltr"
                required
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              {t("to")}
              <Input
                type="date"
                dir="ltr"
                required
                min={draft.from}
                value={draft.to}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              {t("limit")}
              <Input
                type="number"
                inputMode="decimal"
                min="1"
                required
                value={draft.limit || ""}
                onChange={(e) => setDraft({ ...draft, limit: Number(e.target.value) })}
              />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t("categories")}</legend>
            <div className="grid max-h-64 gap-1 overflow-y-auto rounded-xl border border-border p-2 sm:grid-cols-2">
              {parents
                .map((p) => [p, ...childrenOf(p.id)])
                .flat()
                .map((c) => (
                  <label
                    key={c.id}
                    className={`flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-accent ${c.parentId ? "ps-7 text-muted-foreground" : "font-medium"}`}
                  >
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={draft.categoryIds.includes(c.id)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          categoryIds: e.target.checked
                            ? [...draft.categoryIds, c.id]
                            : draft.categoryIds.filter((x) => x !== c.id),
                        })
                      }
                    />
                    <span
                      className="size-2 rounded-full"
                      style={{ background: c.color }}
                      aria-hidden
                    />
                    {translateCategoryName(c.name, tCat)}
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={
                !draft.name.trim() ||
                ((draft.dimension ?? "category") === "category"
                  ? !draft.categoryIds.length
                  : !draft.target?.trim()) ||
                !(draft.limit > 0) ||
                draft.to < draft.from
              }
            >
              {t("save")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}

      {pref.isError ? (
        <p role="alert" className="text-sm">
          {t("loadFailed")}
        </p>
      ) : !pref.isFetched ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("loading")}
        </p>
      ) : trackers.length === 0 && !draft ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
          <Target className="mx-auto mb-3 size-8 text-primary" aria-hidden />
          <p className="font-semibold">{t("emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{t("emptyHint")}</p>
        </div>
      ) : (
        trackers.length > 0 && (
          <section
            aria-label={t("title")}
            className="overflow-hidden rounded-2xl border border-border bg-card"
          >
            <ul className="divide-y divide-border">
              {trackers.map((x, i) => {
                const data = summaries[i]?.data;
                const nonCategory = !!x.dimension && x.dimension !== "category";
                const external = spendQueries[i]?.data;
                const rows = nonCategory
                  ? [{ categoryId: -1, parentId: null, spent: external?.spent ?? 0 }]
                  : (data?.categoriesWithData ?? []).map((c) => ({
                      categoryId: c.categoryId,
                      parentId: c.parentId,
                      spent: c.spent,
                    }));
                const ready = nonCategory ? external !== undefined : !!data;
                const s = trackerStatus(x, rows, now);
                const dimensionLabel =
                  x.dimension === "tag"
                    ? t("dimTag")
                    : x.dimension === "account"
                      ? t("dimAccount")
                      : x.dimension === "payee"
                        ? t("dimPayee")
                        : t("dimCategory");
                const pct = Math.round(s.used * 100);
                const chip =
                  s.state === "ended"
                    ? t("ended")
                    : s.state === "upcoming"
                      ? t("upcoming")
                      : s.daysLeft === 1
                        ? t("lastDay")
                        : t("daysLeft", { n: s.daysLeft });
                return (
                  <li
                    key={x.id}
                    className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold" title={x.name}>
                        {x.name}
                      </p>
                      <p
                        className="truncate text-xs text-muted-foreground"
                        title={
                          nonCategory
                            ? `${dimensionLabel}: ${x.target}`
                            : x.categoryIds.map(catName).join(", ")
                        }
                      >
                        {date(x.from)} – {date(x.to)} ·{" "}
                        {nonCategory
                          ? `${dimensionLabel}: ${x.target}`
                          : x.categoryIds.map(catName).filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{t("used")}</span>
                        <span className="flex items-center gap-1.5">
                          <bdi
                            className={`font-semibold tabular-nums ${s.over ? "text-expense" : ""}`}
                          >
                            {ready ? `${pct}%` : "..."}
                          </bdi>
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px]">
                            {chip}
                          </span>
                        </span>
                      </div>
                      <div
                        className="h-2 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label={t("usedOf", { name: x.name })}
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`h-full rounded-full ${s.over ? "bg-expense" : "bg-status-on-track"}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <Link
                        href={`/transactions?month=${x.to.slice(0, 7)}`}
                        className="text-end text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <bdi
                          className={`block font-semibold tabular-nums ${s.over ? "text-expense" : ""}`}
                          data-money
                        >
                          {money(s.spent)}
                        </bdi>
                        <span className="text-xs text-muted-foreground">
                          {t("ofLimit", { limit: money(x.limit) })}
                        </span>
                      </Link>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t("delete", { name: x.name })}
                        onClick={() => {
                          if (window.confirm(t("confirmDelete", { name: x.name })))
                            void save(trackers.filter((y) => y.id !== x.id));
                        }}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )
      )}
    </div>
  );
}
