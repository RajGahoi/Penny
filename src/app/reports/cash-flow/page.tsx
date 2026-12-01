import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { CashFlowReport } from "@/components/reports/cash-flow-report";

export const dynamic = "force-dynamic";

export default async function CashFlowReportPage() {
  const t = await getTranslations("reports");
  return (
    <AppShell>
      <PageHeader title={t("cashFlow")} largeTitle={false} />
      <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <CashFlowReport />
      </div>
    </AppShell>
  );
}
