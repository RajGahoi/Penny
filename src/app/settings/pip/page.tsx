import { getTranslations } from "next-intl/server";
import { Brain } from "lucide-react";
import { SectionShell } from "@/components/settings/section-shell";
import { PipMemorySection } from "@/components/settings/pip-memory-section";

export default async function PipSettingsPage() {
  const t = await getTranslations("settings.pip");
  return (
    <SectionShell title={t("title")} description={t("description")} icon={<Brain aria-hidden />}>
      <PipMemorySection />
    </SectionShell>
  );
}
