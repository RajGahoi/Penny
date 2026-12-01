/** "HH:MM" -> minutes since midnight; null for anything else. */
export function minutesOfDay(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Quiet hours may cross midnight (22:00-07:00). Equal ends mean "no window",
 * so an accidental 00:00-00:00 does not silence every notification.
 */
export function isWithinQuietHours(date: Date, start: string, end: string): boolean {
  const from = minutesOfDay(start);
  const to = minutesOfDay(end);
  if (from == null || to == null || from === to) return false;
  const now = date.getHours() * 60 + date.getMinutes();
  return from < to ? now >= from && now < to : now >= from || now < to;
}
