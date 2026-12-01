"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { MonitorSmartphone, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingCard } from "@/components/settings/section-shell";

interface Session {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  userAgent: string | null;
  ip: string | null;
  current: boolean;
}

async function loadSessions(): Promise<Session[]> {
  const response = await fetch("/api/access/sessions", { cache: "no-store" });
  if (!response.ok) throw new Error("sessions");
  return ((await response.json()) as { sessions?: Session[] }).sessions ?? [];
}

export function DevicesList() {
  const t = useTranslations("settings.devices");
  const locale = useLocale();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["access-sessions"], queryFn: loadSessions });
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value.replace(" ", "T") + "Z"));

  async function revoke(id: string) {
    const response = await fetch("/api/access/sessions", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) return toast.error(t("revoke"));
    await qc.invalidateQueries({ queryKey: ["access-sessions"] });
    toast.success(t("revoked"));
  }

  async function revokeOthers() {
    if (!window.confirm(t("confirmOthers"))) return;
    const response = await fetch("/api/access/sessions", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ others: true }),
    });
    if (!response.ok) return toast.error(t("revokeOthers"));
    await qc.invalidateQueries({ queryKey: ["access-sessions"] });
    toast.success(t("revoked"));
  }

  return (
    <SettingCard
      title={t("title")}
      aside={
        <Button variant="outline" size="sm" onClick={revokeOthers}>
          <ShieldOff className="size-4" aria-hidden />
          {t("revokeOthers")}
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted-foreground">{t("description")}</p>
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
          {q.data.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
              <MonitorSmartphone className="size-5 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {session.userAgent ?? session.ip ?? "Browser"}
                  {session.current && (
                    <span className="ms-2 rounded-full bg-accent px-2 py-0.5 text-xs">
                      {t("current")}
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("created")} {date(session.createdAt)} · {t("lastSeen")}{" "}
                  {date(session.lastSeenAt)}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => revoke(session.id)}>
                {t("revoke")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </SettingCard>
  );
}
