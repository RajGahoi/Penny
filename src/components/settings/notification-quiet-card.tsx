"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SettingCard, SettingRow } from "@/components/settings/section-shell";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getSettings, updateSettings } from "@/lib/api";
import type { AppSettings } from "@/lib/types";

/** Desktop notification quiet hours; enforced while the app is open. */
export function NotificationQuietCard() {
  const t = useTranslations("notificationSettings");
  const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings });

  if (!settings.data) {
    return (
      <SettingCard title={t("title")}>
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </SettingCard>
    );
  }

  return (
    <QuietForm
      key={`${settings.data.notifyQuietEnabled}-${settings.data.notifyQuietStart}-${settings.data.notifyQuietEnd}`}
      settings={settings.data}
    />
  );
}

function QuietForm({ settings }: { settings: AppSettings }) {
  const t = useTranslations("notificationSettings");
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(settings.notifyQuietEnabled);
  const [start, setStart] = useState(settings.notifyQuietStart);
  const [end, setEnd] = useState(settings.notifyQuietEnd);

  const save = useMutation({
    mutationFn: (patch: Partial<AppSettings>) => updateSettings(patch),
    onSuccess: () => {
      toast.success(t("saved"));
      void qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: () => {
      toast.error(t("failed"));
      void qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  return (
    <SettingCard title={t("title")} description={t("description")}>
      <SettingRow label={t("enable")} htmlFor="quiet-enabled" hint={t("enableHint")}>
        <Switch
          id="quiet-enabled"
          checked={enabled}
          onCheckedChange={(value) => {
            setEnabled(value);
            save.mutate({ notifyQuietEnabled: value });
          }}
        />
      </SettingRow>
      <div className="grid gap-3 pt-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium">
          {t("start")}
          <Input
            type="time"
            dir="ltr"
            value={start}
            disabled={!enabled || save.isPending}
            onChange={(event) => setStart(event.target.value)}
            onBlur={() => save.mutate({ notifyQuietStart: start })}
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          {t("end")}
          <Input
            type="time"
            dir="ltr"
            value={end}
            disabled={!enabled || save.isPending}
            onChange={(event) => setEnd(event.target.value)}
            onBlur={() => save.mutate({ notifyQuietEnd: end })}
          />
        </label>
      </div>
    </SettingCard>
  );
}
