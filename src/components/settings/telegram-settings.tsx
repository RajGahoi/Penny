"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Forward } from "@/components/ui/dir-chevron";
import { Send } from "lucide-react";
import {
  SectionShell,
  SettingCard,
  SettingList,
  SettingRow,
} from "@/components/settings/section-shell";

interface DigestSettings {
  daily: { enabled: boolean; time: string };
  weekly: { enabled: boolean; weekday: number; time: string };
}

interface Status {
  connected: boolean;
  linked: boolean;
  username: string | null;
  code: string | null;
  hideAmounts: boolean;
  digest: DigestSettings;
}

const call = async (method: string, body?: unknown): Promise<Status> => {
  const res = await fetch("/api/telegram", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok)
    throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "failed");
  return res.json();
};

/** Connect a Telegram bot the user made with BotFather; linking happens by opening the bot from here. */
export function TelegramSettings() {
  const t = useTranslations("telegram");
  const qc = useQueryClient();
  const [token, setToken] = useState("");
  const status = useQuery({
    queryKey: ["telegram"],
    queryFn: () => call("GET"),
    // Wait for the user to press Start in Telegram.
    refetchInterval: (q) => (q.state.data?.connected && !q.state.data.linked ? 3000 : false),
  });
  const save = useMutation({
    mutationFn: () => call("POST", { token }),
    onSuccess: (d) => {
      setToken("");
      qc.setQueryData(["telegram"], d);
    },
  });
  const remove = useMutation({
    mutationFn: () => call("DELETE"),
    onSuccess: (d) => qc.setQueryData(["telegram"], d),
  });
  const hide = useMutation({
    mutationFn: (on: boolean) => call("PATCH", { hideAmounts: on }),
    onSuccess: (d) => qc.setQueryData(["telegram"], d),
  });
  const s = status.data;
  const digest = useMutation({
    mutationFn: (patch: Partial<DigestSettings>) =>
      call("PATCH", { digest: { ...s!.digest, ...patch } }),
    onSuccess: (d) => qc.setQueryData(["telegram"], d),
  });

  return (
    <SectionShell title={t("title")} description={t("description")} icon={<Send aria-hidden />}>
      {s?.linked ? (
        <SettingCard
          title={t("linked", { name: `@${s.username ?? ""}` })}
          description={t("linkedHint")}
        >
          <SettingList>
            <SettingRow label={t("hideAmounts")} hint={t("hideAmountsHint")} htmlFor="tg-hide">
              <Switch
                id="tg-hide"
                checked={s.hideAmounts}
                onCheckedChange={(on) => hide.mutate(on)}
                disabled={hide.isPending}
              />
            </SettingRow>
            <SettingRow label={t("dailyDigest")} hint={t("dailyDigestHint")} htmlFor="tg-daily">
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={s.digest.daily.time}
                  onChange={(event) =>
                    digest.mutate({
                      daily: { ...s.digest.daily, time: event.target.value || "09:00" },
                    })
                  }
                  className="h-9 w-28"
                  dir="ltr"
                  aria-label={t("dailyDigest")}
                />
                <Switch
                  id="tg-daily"
                  checked={s.digest.daily.enabled}
                  onCheckedChange={(on) =>
                    digest.mutate({ daily: { ...s.digest.daily, enabled: on } })
                  }
                  disabled={digest.isPending}
                />
              </div>
            </SettingRow>
            <SettingRow label={t("weeklyDigest")} hint={t("weeklyDigestHint")} htmlFor="tg-weekly">
              <div className="flex items-center gap-2">
                <select
                  value={s.digest.weekly.weekday}
                  onChange={(event) =>
                    digest.mutate({
                      weekly: { ...s.digest.weekly, weekday: Number(event.target.value) },
                    })
                  }
                  className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
                  aria-label={t("weeklyDigest")}
                >
                  {t("weekdays")
                    .split(",")
                    .map((day, index) => (
                      <option key={day} value={index}>
                        {day}
                      </option>
                    ))}
                </select>
                <Input
                  type="time"
                  value={s.digest.weekly.time}
                  onChange={(event) =>
                    digest.mutate({
                      weekly: { ...s.digest.weekly, time: event.target.value || "10:00" },
                    })
                  }
                  className="h-9 w-28"
                  dir="ltr"
                  aria-label={t("weeklyDigest")}
                />
                <Switch
                  id="tg-weekly"
                  checked={s.digest.weekly.enabled}
                  onCheckedChange={(on) =>
                    digest.mutate({ weekly: { ...s.digest.weekly, enabled: on } })
                  }
                  disabled={digest.isPending}
                />
              </div>
            </SettingRow>
            <div className="pt-1">
              <Button
                variant="ghost"
                className="-mx-3 text-destructive hover:text-destructive"
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
              >
                {t("disconnect")}
              </Button>
            </div>
          </SettingList>
        </SettingCard>
      ) : s?.connected && s.code ? (
        <SettingCard title={t("step2Title")} description={t("step2Hint")}>
          <a
            href={`https://t.me/${s.username}?start=${s.code}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ size: "lg" })}
          >
            {t("open", { name: `@${s.username}` })}
            <Forward />
          </a>
          <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
            {t("waiting")}
          </p>
        </SettingCard>
      ) : (
        <SettingCard title={t("step1Title")}>
          <SettingList>
            <ol className="list-decimal space-y-1 pb-3 ps-5 text-sm text-muted-foreground">
              <li>{t("howBotFather")}</li>
              <li>{t("howNewBot")}</li>
              <li>{t("howCopy")}</li>
            </ol>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate();
              }}
              className="space-y-2 pt-3"
            >
              <Label htmlFor="tg-token" className="font-medium">
                {t("tokenLabel")}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="tg-token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="h-11 flex-1"
                  dir="ltr"
                  aria-describedby="tg-privacy"
                />
                <Button type="submit" className="h-11" disabled={!token.trim() || save.isPending}>
                  {t("connect")}
                </Button>
              </div>
              {save.error && (
                <p className="text-sm text-destructive" role="alert">
                  {t(save.error.message === "invalid_token" ? "errorFormat" : "errorRejected")}
                </p>
              )}
              <p id="tg-privacy" className="text-footnote text-muted-foreground">
                {t("privacy")}
              </p>
            </form>
          </SettingList>
        </SettingCard>
      )}
    </SectionShell>
  );
}
