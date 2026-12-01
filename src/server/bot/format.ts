import "server-only";

import { getGlobalSetting } from "../db/queries/settings";

export type BotLocale = "he" | "en";

interface BotButton {
  text: string;
  callback_data: string;
}

export interface BotMarkup {
  inline_keyboard: BotButton[][];
}

export const botLocale = (): BotLocale => (getGlobalSetting("language") === "en" ? "en" : "he");

export const esc = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const HIDDEN = "•••";

export function botMoney(value: number, hide: boolean, locale: BotLocale = botLocale()): string {
  if (hide) return HIDDEN;
  return `₪${Math.round(value).toLocaleString(locale === "he" ? "he-IL" : "en-US")}`;
}

export function botDate(value: string, locale: BotLocale = botLocale()): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export const txt = (locale: BotLocale, he: string, en: string): string =>
  locale === "he" ? he : en;

export const KIND_LABEL: Record<string, { he: string; en: string }> = {
  statement: { he: "דף חשבון", en: "Statement" },
  pension_report: { he: "דוח פנסיה", en: "Pension report" },
  insurance_policy: { he: "פוליסת ביטוח", en: "Insurance policy" },
  receipt: { he: "קבלה", en: "Receipt" },
  tax_form: { he: "טופס מס", en: "Tax form" },
  other: { he: "מסמך", en: "Document" },
};

export const STATUS_LABEL: Record<string, { he: string; en: string }> = {
  pending: { he: "ממתין", en: "Pending" },
  extracting: { he: "מחלץ", en: "Extracting" },
  needs_review: { he: "לאישור", en: "Needs review" },
  approved: { he: "אושר", en: "Approved" },
  rejected: { he: "נדחה", en: "Rejected" },
  failed: { he: "נכשל", en: "Failed" },
};
