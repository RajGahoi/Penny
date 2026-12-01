import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { InvestmentProjection } from "@/components/reports/investment-projection";

export const dynamic = "force-dynamic";

export default async function InvestmentProjectionPage() {
  const t = await getTranslations("reports");
  return (
    <AppShell>
      <PageHeader title={t("investmentProjection")} largeTitle={false} />
      <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <InvestmentProjection />
      </div>
    </AppShell>
  );
}
