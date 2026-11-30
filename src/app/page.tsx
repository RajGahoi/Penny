import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { onboardingStep } from "@/server/lib/onboarding";
import { HOME_VIEW_COOKIE, homeViewFrom } from "@/lib/home-view";
import { isAutopilotEnabled } from "@/server/lib/feature-flags";

export const dynamic = "force-dynamic";

/** Autopilot's landing surface; the calm Focus view and the detailed dashboard stay available. */
export default async function Home() {
  // A new install (or one that stopped half way) goes to first-run onboarding; it can be skipped from there.
  if (onboardingStep()) redirect("/setup");
  if (!isAutopilotEnabled()) redirect("/focus");
  // Someone who explicitly chose Focus keeps it; everyone else lands on Today.
  if (homeViewFrom((await cookies()).get(HOME_VIEW_COOKIE)?.value) === "focus") redirect("/focus");
  redirect("/today");
}
