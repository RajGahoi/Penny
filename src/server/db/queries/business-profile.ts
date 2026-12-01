import "server-only";

import { getWorkspaceSetting, setWorkspaceSetting } from "./settings";
import type { VatFrequency } from "@/lib/tax-pack";

type BusinessMode = "osek_patur" | "osek_murshe" | "company";

export interface BusinessProfile {
  mode: BusinessMode;
  vatRegistered: boolean;
  vatFrequency: VatFrequency;
  pricesIncludeVat: boolean;
  taxReservePct: number;
  fiscalYear: number;
}

const EMPTY_BUSINESS_PROFILE: BusinessProfile = {
  mode: "osek_patur",
  vatRegistered: false,
  vatFrequency: "monthly",
  pricesIncludeVat: false,
  taxReservePct: 0,
  fiscalYear: new Date().getFullYear(),
};

const MODES: BusinessMode[] = ["osek_patur", "osek_murshe", "company"];
const FREQUENCIES: VatFrequency[] = ["monthly", "bi_monthly"];

export function parseBusinessProfile(raw: unknown): BusinessProfile {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...EMPTY_BUSINESS_PROFILE };
  const value = raw as Record<string, unknown>;
  const mode = MODES.includes(value.mode as BusinessMode)
    ? (value.mode as BusinessMode)
    : EMPTY_BUSINESS_PROFILE.mode;
  const vatFrequency = FREQUENCIES.includes(value.vatFrequency as VatFrequency)
    ? (value.vatFrequency as VatFrequency)
    : "monthly";
  const reserve = Number(value.taxReservePct);
  const year = Number(value.fiscalYear);
  return {
    mode,
    vatRegistered: value.vatRegistered === true,
    vatFrequency,
    pricesIncludeVat: value.pricesIncludeVat === true,
    taxReservePct: Number.isFinite(reserve) ? Math.max(0, Math.min(100, reserve)) : 0,
    fiscalYear:
      Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : new Date().getFullYear(),
  };
}

export function getBusinessProfile(workspaceId: number): BusinessProfile {
  const raw = getWorkspaceSetting(workspaceId, "business_profile");
  if (!raw) return { ...EMPTY_BUSINESS_PROFILE };
  try {
    return parseBusinessProfile(JSON.parse(raw));
  } catch {
    return { ...EMPTY_BUSINESS_PROFILE };
  }
}

export function isBusinessModeOn(workspaceId: number): boolean {
  return getWorkspaceSetting(workspaceId, "business_mode") === "true";
}

export function setBusinessProfile(
  workspaceId: number,
  input: Partial<BusinessProfile>,
): BusinessProfile {
  const next = parseBusinessProfile({ ...getBusinessProfile(workspaceId), ...input });
  setWorkspaceSetting(workspaceId, "business_profile", JSON.stringify(next));
  return next;
}

/** Enabling business mode is separate from filling the profile. */
export function setBusinessMode(workspaceId: number, on: boolean): void {
  setWorkspaceSetting(workspaceId, "business_mode", on ? "true" : "false");
}
