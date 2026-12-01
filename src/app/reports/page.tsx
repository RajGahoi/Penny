import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BarChart3, Calculator, Coins, Landmark, PieChart, TrendingUp } from "lucide-react";
import { AppShell, PageHeader } from "@/components/layout/app-shell";
import { SettingCard } from "@/components/settings/section-shell";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const t = await getTranslations("reports");
  const links = [
    { href: "/reports/trends", title: t("trends"), description: t("trendsDesc"), Icon: TrendingUp },
    {
      href: "/reports/cash-flow",
      title: t("cashFlow"),
      description: t("cashFlowDesc"),
      Icon: BarChart3,
    },
    { href: "/net-worth", title: t("netWorth"), description: t("netWorthDesc"), Icon: Landmark },
    {
      href: "/reports/net-worth-drivers",
      title: t("netWorthDrivers"),
      description: t("netWorthDriversDesc"),
      Icon: TrendingUp,
    },
    {
      href: "/reports/contributions",
      title: t("contributions"),
      description: t("contributionsDesc"),
      Icon: Coins,
    },
    {
      href: "/reports/investment-projection",
      title: t("investmentProjection"),
      description: t("investmentProjectionDesc"),
      Icon: Calculator,
    },
    { href: "/pivot", title: t("pivot"), description: t("description"), Icon: PieChart },
    { href: "/fi", title: t("fi"), description: t("description"), Icon: Coins },
  ];
  return (
    <AppShell>
      <PageHeader title={t("title")} largeTitle={false} />
      <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-3 md:px-6 lg:px-8">
        <p className="mb-4 text-sm text-muted-foreground">{t("description")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {links.map(({ href, title, description, Icon }) => (
            <Link
              key={href}
              href={href}
              className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-ring"
            >
              <SettingCard title={title}>
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-5 text-muted-foreground" aria-hidden />
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
              </SettingCard>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
