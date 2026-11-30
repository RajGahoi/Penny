import "server-only";

import { getWorkspaceSetting, setWorkspaceSetting } from "@/server/db/queries/settings";

type FeatureFlag = "autopilot_inbox" | "autopilot_coach" | "business_mode" | "doc_ai";

const ENV: Record<FeatureFlag, string> = {
  autopilot_inbox: "PENNY_FLAG_INBOX",
  autopilot_coach: "PENNY_FLAG_COACH",
  business_mode: "PENNY_FLAG_BUSINESS",
  doc_ai: "PENNY_FLAG_DOC_AI",
};

/** Autopilot's Today landing is opt-in; the existing dashboard stays the default home. */
export const isAutopilotEnabled = () =>
  process.env.PENNY_AUTOPILOT === "1" || process.env.PENNY_AUTOPILOT === "true";

/** A workspace setting wins over the environment; both win over the product default. */
export function isFeatureEnabled(workspaceId: number, flag: FeatureFlag): boolean {
  const stored = getWorkspaceSetting(workspaceId, `flag_${flag}`);
  if (stored === "true") return true;
  if (stored === "false") return false;
  const env = process.env[ENV[flag]];
  if (env === "1" || env === "true") return true;
  if (env === "0" || env === "false") return false;
  // Beta default: the document inbox and coach are visible, business and cloud documents are opt-in.
  return flag === "autopilot_inbox" || flag === "autopilot_coach";
}

export function setFeatureEnabled(workspaceId: number, flag: FeatureFlag, enabled: boolean): void {
  setWorkspaceSetting(workspaceId, `flag_${flag}`, enabled ? "true" : "false");
}
