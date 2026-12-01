"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingCard } from "@/components/settings/section-shell";
import { PIP_PROVIDER_SCOPES } from "@/lib/pip";

interface MemoryRow {
  id: number;
  kind: string;
  key: string;
  value: unknown;
  source: string;
  confidence: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Consent {
  provider: string;
  scopes: string[];
  granted: boolean;
  updatedAt: string;
}

const KINDS = ["goal", "preference", "constraint", "decision", "life-event"];
const PROVIDERS = ["claude", "ollama", "codex", "gemini", "opencode", "kilo"];

async function loadMemory(): Promise<MemoryRow[]> {
  const response = await fetch("/api/pip/memory", { cache: "no-store" });
  if (!response.ok) throw new Error("memory");
  return ((await response.json()) as { memory?: MemoryRow[] }).memory ?? [];
}

async function loadConsent(): Promise<Consent[]> {
  const response = await fetch("/api/pip/consent", { cache: "no-store" });
  if (!response.ok) throw new Error("consent");
  return ((await response.json()) as { consent?: Consent[] }).consent ?? [];
}

export function PipMemorySection() {
  const t = useTranslations("settings.pip");
  const qc = useQueryClient();
  const memory = useQuery({ queryKey: ["pip-memory"], queryFn: loadMemory });
  const consent = useQuery({ queryKey: ["pip-consent"], queryFn: loadConsent });
  const [kind, setKind] = useState(KINDS[0]);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  async function add() {
    if (!key.trim()) return;
    let parsed: unknown = value;
    try {
      parsed = value.trim() ? JSON.parse(value) : null;
    } catch {
      // A plain string is a valid memory value; JSON is only a convenience.
    }
    const response = await fetch("/api/pip/memory", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind,
        key: key.trim(),
        value: parsed,
        confidence: 1,
        expiresAt: expiresAt || null,
      }),
    });
    if (!response.ok) return toast.error(t("add"));
    setKey("");
    setValue("");
    setExpiresAt("");
    await qc.invalidateQueries({ queryKey: ["pip-memory"] });
    toast.success(t("saved"));
  }

  async function remove(id: number) {
    const response = await fetch("/api/pip/memory", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) return toast.error(t("delete"));
    await qc.invalidateQueries({ queryKey: ["pip-memory"] });
    toast.success(t("deleted"));
  }

  async function setConsent(provider: string, scopes: string[], granted: boolean) {
    const response = await fetch("/api/pip/consent", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, scopes, granted }),
    });
    if (!response.ok) return toast.error(t("save"));
    await qc.invalidateQueries({ queryKey: ["pip-consent"] });
    toast.success(t("saved"));
  }

  const byProvider = new Map((consent.data ?? []).map((row) => [row.provider, row]));
  return (
    <div className="space-y-5">
      <SettingCard title={t("memory")}>
        <p className="mb-3 text-sm text-muted-foreground">{t("memoryHint")}</p>
        {memory.isError ? (
          <p role="alert" className="text-sm">
            {t("empty")}
          </p>
        ) : !memory.data || memory.data.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="mb-4 divide-y divide-border">
            {memory.data.map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">
                    {row.kind} · {row.key}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {JSON.stringify(row.value)}
                    {row.expiresAt ? ` · ${t("expires")} ${row.expiresAt.slice(0, 10)}` : ""}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(row.id)}
                  aria-label={t("delete")}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground">
            {t("kind")}
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
            >
              {KINDS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            {t("key")}
            <Input className="mt-1" value={key} onChange={(event) => setKey(event.target.value)} />
          </label>
          <label className="text-xs text-muted-foreground sm:col-span-2">
            {t("value")}
            <Input
              className="mt-1"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
          <label className="text-xs text-muted-foreground">
            {t("expires")}
            <Input
              className="mt-1"
              type="date"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
          </label>
          <div className="flex items-end">
            <Button onClick={add} disabled={!key.trim()}>
              <Plus className="size-4" aria-hidden />
              {t("add")}
            </Button>
          </div>
        </div>
      </SettingCard>

      <SettingCard title={t("consent")}>
        <p className="mb-3 text-sm text-muted-foreground">{t("consentHint")}</p>
        <ul className="divide-y divide-border">
          {PROVIDERS.map((provider) => {
            const row = byProvider.get(provider);
            return (
              <li key={provider} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{provider}</div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {PIP_PROVIDER_SCOPES.map((scope) => {
                      const checked = row?.scopes.includes(scope) ?? false;
                      return (
                        <label key={scope} className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => {
                              const scopes = new Set(row?.scopes ?? []);
                              if (event.target.checked) scopes.add(scope);
                              else scopes.delete(scope);
                              void setConsent(provider, [...scopes], row?.granted ?? false);
                            }}
                          />
                          {scope}
                        </label>
                      );
                    })}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={row?.granted ?? false}
                    onChange={(event) =>
                      void setConsent(provider, row?.scopes ?? [], event.target.checked)
                    }
                  />
                  {t("granted")}
                </label>
              </li>
            );
          })}
        </ul>
      </SettingCard>
    </div>
  );
}
