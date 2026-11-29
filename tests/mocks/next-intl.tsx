import type { ReactNode } from "react";

// Deterministic stand-in for next-intl in component tests. Messages are stable namespace.key
// strings, so assertions do not depend on copy edits and never need a provider around the tree.
type Values = Record<string, unknown>;

const format = (template: string, values?: Values): string =>
  template.replace(/\{(\w+)[^}]*\}/g, (_match, key: string) => {
    const value = values?.[key];
    return value === undefined ? `{${key}}` : String(value);
  });

export type TranslationValues = Values;
export type TranslationFunction = (key: string, values?: Values) => string;

export function useTranslations(namespace?: string): TranslationFunction {
  return (key, values) =>
    // Seeded category names are data, not copy: returning the key keeps translateCategoryName
    // falling back to the stored name, which is what the real messages do for a custom category.
    namespace === "categoriesSeeded"
      ? key
      : format(namespace ? `${namespace}.${key}` : key, values);
}

export function useMessages(): Record<string, unknown> {
  return {};
}

export function useLocale(): string {
  return "he";
}

export function useTimeZone(): string {
  return "Asia/Jerusalem";
}

export function useNow(): Date {
  return new Date("2026-01-01T00:00:00.000Z");
}

export function useFormatter() {
  return {
    number: (value: number) => String(value),
    dateTime: (value: Date) => value.toISOString(),
    relativeTime: (value: number) => String(value),
    list: (values: string[]) => values.join(", "),
  };
}

export const IntlErrorCode = {
  MISSING_MESSAGE: "MISSING_MESSAGE",
  INSUFFICIENT_PATH: "INSUFFICIENT_PATH",
  INVALID_MESSAGE: "INVALID_MESSAGE",
  INVALID_KEY: "INVALID_KEY",
  ENVIRONMENT_FALLBACK: "ENVIRONMENT_FALLBACK",
} as const;

export type IntlError = {
  code: (typeof IntlErrorCode)[keyof typeof IntlErrorCode];
  message: string;
  originalMessage?: Error;
};

export function NextIntlClientProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
