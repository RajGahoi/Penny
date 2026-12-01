"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Target } from "lucide-react";
import { shekels } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingCard } from "@/components/settings/section-shell";

interface Line {
  categoryId: number;
  name: string;
  base: number;
  goalAmount: number | null;
  goalDue: string | null;
}

interface Payload {
  view: { period: { key: string } };
  lines: Line[];
}

async function load(): Promise<Payload> {
  const response = await fetch("/api/budgets/period", { cache: "no-store" });
  if (!response.ok) throw new Error("budget");
  return (await response.json()) as Payload;
}

function GoalRow({
  line,
  period,
  onSaved,
}: {
  line: Line;
  period: string;
  onSaved: () => Promise<void>;
}) {
  const t = useTranslations("budgetGoals");
  const locale = useLocale();
  const [amount, setAmount] = useState(line.goalAmount?.toString() ?? "");
  const [due, setDue] = useState(line.goalDue ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const response = await fetch("/api/budgets/period", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        categoryId: line.categoryId,
        period,
        goalAmount: amount.trim() === "" ? null : Number(amount),
        goalDue: due.trim() === "" ? null : due,
      }),
    });
    setSaving(false);
    if (!response.ok) return toast.error(t("saveFailed"));
    await onSaved();
    toast.success(t("saved"));
  }

  return (
    <li className="flex flex-wrap items-end gap-2 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{line.name}</div>
        <div className="text-xs text-muted-foreground">
          {t("base")} {shekels(line.base, locale)}
        </div>
      </div>
      <label className="text-xs text-muted-foreground">
        {t("goal")}
        <Input
          className="mt-1 w-28"
          inputMode="numeric"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      <label className="text-xs text-muted-foreground">
        {t("due")}
        <Input
          className="mt-1 w-36"
          type="date"
          value={due}
          onChange={(event) => setDue(event.target.value)}
        />
      </label>
      <Button variant="outline" size="sm" onClick={() => void save()} disabled={saving}>
        <Target className="size-4" aria-hidden />
        {t("save")}
      </Button>
    </li>
  );
}

export function BudgetGoals() {
  const t = useTranslations("budgetGoals");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["budget-goals"], queryFn: load });

  return (
    <SettingCard title={t("title")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("description")}</p>
      {q.isError ? (
        <p role="alert" className="text-sm">
          {t("empty")}
        </p>
      ) : !q.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : q.data.lines.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {q.data.lines.map((line) => (
            <GoalRow
              key={line.categoryId}
              line={line}
              period={q.data.view.period.key}
              onSaved={async () => {
                await qc.invalidateQueries({ queryKey: ["budget-goals"] });
              }}
            />
          ))}
        </ul>
      )}
    </SettingCard>
  );
}
