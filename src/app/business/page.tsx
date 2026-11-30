import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { BusinessReportView } from "@/components/business/business-report";
import { BusinessAutopilot } from "@/components/business/business-autopilot";

export const dynamic = "force-dynamic";

export default async function Page() {
  const t = await getTranslations("business");
  return (
    <AppShell>
      <PageHeader title={t("title")} largeTitle={false} />
      <div className="mx-auto w-full max-w-[1920px] space-y-6 px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <BusinessAutopilot />
        <BusinessReportView />
      </div>
    </AppShell>
  );
}
