import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { InsightsView } from "@/components/insights/insights-view";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  const t = await getTranslations("subscriptions");
  return (
    <AppShell>
      <PageHeader title={t("title")} largeTitle={false} />
      <div className="mx-auto w-full max-w-[1920px] px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <p className="mb-3 text-sm text-muted-foreground">{t("description")}</p>
        <InsightsView part="recurring" />
      </div>
    </AppShell>
  );
}
