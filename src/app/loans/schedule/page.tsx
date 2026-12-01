import { getTranslations } from "next-intl/server";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { LoanSchedule } from "@/components/accounts/loan-schedule";

export const dynamic = "force-dynamic";

export default async function LoanSchedulePage() {
  const t = await getTranslations("loanSchedule");
  return (
    <AppShell>
      <PageHeader title={t("title")} largeTitle={false} />
      <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <LoanSchedule />
      </div>
    </AppShell>
  );
}
