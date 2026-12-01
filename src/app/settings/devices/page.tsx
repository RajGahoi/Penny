import { getTranslations } from "next-intl/server";
import { MonitorSmartphone } from "lucide-react";
import { SectionShell } from "@/components/settings/section-shell";
import { DevicesList } from "@/components/settings/devices-list";

export default async function DevicesPage() {
  const t = await getTranslations("settings.devices");
  return (
    <SectionShell
      title={t("title")}
      description={t("description")}
      icon={<MonitorSmartphone aria-hidden />}
    >
      <DevicesList />
    </SectionShell>
  );
}
