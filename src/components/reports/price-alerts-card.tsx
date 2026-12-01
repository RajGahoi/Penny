"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingCard } from "@/components/settings/section-shell";
import { shekels } from "@/lib/money";

interface Alert {
  id: number;
  symbol: string;
  direction: "above" | "below";
  price: number;
  active: boolean;
  triggeredAt: string | null;
}

async function load(): Promise<Alert[]> {
  const response = await fetch("/api/alerts", { cache: "no-store" });
  if (!response.ok) throw new Error("alerts");
  return ((await response.json()) as { alerts?: Alert[] }).alerts ?? [];
}

export function PriceAlertsCard() {
  const t = useTranslations("portfolios");
  const locale = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["price-alerts"], queryFn: load });
  const [symbol, setSymbol] = useState("");
  const [price, setPrice] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");

  async function add() {
    if (!symbol.trim() || !(Number(price) > 0)) return;
    const response = await fetch("/api/alerts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ symbol: symbol.trim(), direction, price: Number(price) }),
    });
    if (!response.ok) return toast.error(t("alertsFailed"));
    setSymbol("");
    setPrice("");
    await qc.invalidateQueries({ queryKey: ["price-alerts"] });
    toast.success(t("alertsSaved"));
  }

  async function remove(id: number) {
    const response = await fetch("/api/alerts", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) return toast.error(t("alertsFailed"));
    await qc.invalidateQueries({ queryKey: ["price-alerts"] });
  }

  return (
    <SettingCard title={t("alertsTitle")}>
      <p className="mb-3 text-sm text-muted-foreground">{t("alertsDesc")}</p>
      {q.isError ? (
        <p role="alert" className="text-sm">
          {t("alertsEmpty")}
        </p>
      ) : !q.data || q.data.length === 0 ? (
        <p className="mb-3 text-sm text-muted-foreground">{t("alertsEmpty")}</p>
      ) : (
        <ul className="mb-4 divide-y divide-border">
          {q.data.map((alert) => (
            <li key={alert.id} className="flex items-center gap-3 py-2 text-sm">
              <Bell className="size-4 text-muted-foreground" aria-hidden />
              <span className="font-medium">{alert.symbol}</span>
              <span className="flex-1 text-muted-foreground">
                {alert.direction === "above" ? "=" : "="} {shekels(alert.price, locale)}
                {!alert.active && <span className="ms-2 text-xs">{t("triggered")}</span>}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("remove")}
                onClick={() => remove(alert.id)}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">
          {t("symbol")}
          <Input
            className="mt-1 w-24"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          {t("direction")}
          <select
            className="mt-1 min-h-11 rounded-lg border border-border bg-card px-2 text-sm"
            value={direction}
            onChange={(e) => setDirection(e.target.value as "above" | "below")}
          >
            <option value="above">{t("above")}</option>
            <option value="below">{t("below")}</option>
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          {t("price")}
          <Input
            className="mt-1 w-28"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <Button onClick={add} disabled={!symbol.trim() || !(Number(price) > 0)}>
          {t("addAlert")}
        </Button>
      </div>
    </SettingCard>
  );
}
