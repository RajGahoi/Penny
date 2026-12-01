"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { getAssets } from "@/lib/api";
import { shekels } from "@/lib/money";
import { SettingCard } from "@/components/settings/section-shell";

const PORTFOLIO_TYPES = new Set(["stock", "fund", "bond", "crypto", "metal"]);

export function Portfolios() {
  const t = useTranslations("portfolios");
  const locale = useLocale();
  const q = useQuery({ queryKey: ["assets"], queryFn: getAssets });
  const holdings = (q.data?.assets ?? []).filter(
    (asset) => !asset.isLiability && PORTFOLIO_TYPES.has(asset.type),
  );
  const total = holdings.reduce((sum, asset) => sum + (asset.valueIls ?? 0), 0);
  return (
    <SettingCard title={t("title")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("description")}</p>
      {q.isError ? (
        <p role="alert" className="text-sm">
          {t("empty")}
        </p>
      ) : !q.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : holdings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-2 text-start font-medium">{t("holding")}</th>
                <th className="py-2 text-end font-medium">{t("quantity")}</th>
                <th className="py-2 text-end font-medium">{t("value")}</th>
                <th className="py-2 text-end font-medium">{t("gain")}</th>
                <th className="py-2 text-end font-medium">{t("allocation")}</th>
              </tr>
            </thead>
            <tbody>
              {holdings
                .sort((a, b) => (b.valueIls ?? 0) - (a.valueIls ?? 0))
                .map((asset) => (
                  <tr key={asset.id} className="border-t border-border">
                    <td className="py-2">
                      <div className="font-medium">{asset.symbol ?? asset.name}</div>
                      <div className="text-xs text-muted-foreground">{asset.name}</div>
                    </td>
                    <td className="py-2 text-end tabular-nums">{asset.quantity ?? "-"}</td>
                    <td className="py-2 text-end tabular-nums">
                      {asset.valueIls == null ? "-" : shekels(asset.valueIls, locale)}
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      {asset.gainIls == null ? "-" : shekels(asset.gainIls, locale)}
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      {total > 0 && asset.valueIls != null
                        ? `${Math.round((asset.valueIls / total) * 100)}%`
                        : "-"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </SettingCard>
  );
}
