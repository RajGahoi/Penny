import { utcDay } from "./dates";

/** Days the Telegram summary goes out (Sunday, Tuesday, Thursday), and the hour from which it may. */
const DIGEST_DAYS = [0, 2, 4];
const DIGEST_HOUR = 9;

/** Israel's date, weekday and hour for an instant. */
export function israelClock(now: Date): { date: string; weekday: number; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jerusalem",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday, hour: Number(parts.hour) };
}

/** True once per summary day, from DIGEST_HOUR on, unless today's summary was already sent. */
export function digestDue(now: Date, lastSent: string | null): boolean {
  const { date, weekday, hour } = israelClock(now);
  return DIGEST_DAYS.includes(weekday) && hour >= DIGEST_HOUR && lastSent !== date;
}

export interface DigestSettings {
  daily: { enabled: boolean; time: string };
  weekly: { enabled: boolean; weekday: number; time: string };
}

export const DEFAULT_DIGEST_SETTINGS: DigestSettings = {
  daily: { enabled: true, time: "09:00" },
  weekly: { enabled: true, weekday: 0, time: "10:00" },
};

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseDigestSettings(raw: unknown): DigestSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...DEFAULT_DIGEST_SETTINGS };
  const value = raw as Record<string, unknown>;
  const daily = (value.daily ?? {}) as Record<string, unknown>;
  const weekly = (value.weekly ?? {}) as Record<string, unknown>;
  const weekday = Number(weekly.weekday);
  return {
    daily: {
      enabled: daily.enabled !== false,
      time: typeof daily.time === "string" && HHMM.test(daily.time) ? daily.time : "09:00",
    },
    weekly: {
      enabled: weekly.enabled !== false,
      weekday:
        Number.isInteger(weekday) && weekday >= 0 && weekday <= 6
          ? weekday
          : DEFAULT_DIGEST_SETTINGS.weekly.weekday,
      time: typeof weekly.time === "string" && HHMM.test(weekly.time) ? weekly.time : "10:00",
    },
  };
}

/** Israel's date, weekday, hour and minute for an instant. */
function israelClockParts(now: Date): {
  date: string;
  weekday: number;
  hour: number;
  minute: number;
} {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jerusalem",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

const minutes = (hhmm: string) => {
  const match = HHMM.exec(hhmm);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

function inQuiet(current: number, start: string, end: string): boolean {
  const from = minutes(start);
  const to = minutes(end);
  if (from == null || to == null || from === to) return false;
  return from < to ? current >= from && current < to : current >= from || current < to;
}

function weekStart(date: string): string {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  return utcDay(day);
}

/**
 * Which digest is due now: the weekly review first on its weekday, then the daily action.
 * Sent dates are stored per kind so a restart never repeats one.
 */
export function digestKindDue(
  now: Date,
  settings: DigestSettings,
  sent: { daily: string | null; weekly: string | null },
  quiet?: { enabled: boolean; start: string; end: string },
): "weekly" | "daily" | null {
  const clock = israelClockParts(now);
  const current = clock.hour * 60 + clock.minute;
  if (quiet?.enabled && inQuiet(current, quiet.start, quiet.end)) return null;
  if (
    settings.weekly.enabled &&
    settings.weekly.weekday === clock.weekday &&
    current >= (minutes(settings.weekly.time) ?? 0) &&
    (!sent.weekly || weekStart(sent.weekly) !== weekStart(clock.date))
  )
    return "weekly";
  if (
    settings.daily.enabled &&
    current >= (minutes(settings.daily.time) ?? 0) &&
    sent.daily !== clock.date
  )
    return "daily";
  return null;
}
