import { getTranslations } from "next-intl/server";
import { Network } from "lucide-react";
import { BetaBadge, SectionShell, SettingCard } from "@/components/settings/section-shell";
import { AGGREGATOR_REGISTRY } from "@/server/aggregators/registry";

export default async function AggregatorsSettingsPage() {
  const t = await getTranslations("settings.aggregators");
  const groups = [
    {
      title: t("available"),
      providers: AGGREGATOR_REGISTRY.filter((provider) => provider.status === "available"),
    },
    {
      title: t("partnership"),
      providers: AGGREGATOR_REGISTRY.filter((provider) => provider.status === "partnership"),
    },
  ];
  return (
    <SectionShell title={t("title")} description={t("description")} icon={<Network aria-hidden />}>
      <div className="space-y-5">
        {groups.map((group) => (
          <SettingCard key={group.title} title={group.title}>
            {group.providers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {group.providers.map((provider) => (
                  <li key={provider.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {provider.name}
                        {provider.beta && <BetaBadge label={t("beta")} />}
                        {provider.importOnly && (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-xs">
                            {t("importOnly")}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {provider.kind} · {provider.auth}
                        {provider.note ? ` · ${provider.note}` : ""}
                      </div>
                    </div>
                    {provider.docsUrl && (
                      <a
                        href={provider.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {t("docs")}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </SettingCard>
        ))}
      </div>
    </SectionShell>
  );
}
