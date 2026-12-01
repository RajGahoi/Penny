"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingCard } from "@/components/settings/section-shell";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Shows an install button only when the browser offers one; iOS Safari has no event. */
export function InstallAppCard() {
  const t = useTranslations("settings.general");
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (!event || installed) return null;
  return (
    <SettingCard title={t("install")}>
      <p className="mb-3 text-sm text-muted-foreground">{t("installHint")}</p>
      <Button
        variant="outline"
        onClick={() => {
          void event.prompt();
          setEvent(null);
        }}
      >
        <Download className="size-4" aria-hidden />
        {t("installAction")}
      </Button>
    </SettingCard>
  );
}
