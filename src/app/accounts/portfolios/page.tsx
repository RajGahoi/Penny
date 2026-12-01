import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { Portfolios } from "@/components/reports/portfolios";
import { PriceAlertsCard } from "@/components/reports/price-alerts-card";

export const dynamic = "force-dynamic";

export default async function PortfoliosPage() {
  const t = await getTranslations("portfolios");
  return (
    <AppShell>
      <PageHeader title={t("title")} largeTitle={false} />
      <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <Portfolios />
        <div className="mt-4">
          <PriceAlertsCard />
        </div>
      </div>
    </AppShell>
  );
}
