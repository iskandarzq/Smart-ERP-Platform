// Date-only helpers for `YYYY-MM-DD` strings. Due dates carry no time or timezone, and
// "today" across the app is the UTC calendar date, so client and server always agree.

const MS_PER_DAY = 86_400_000;

/** The UTC calendar date of `date`, as `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Adds whole days (negative to subtract) to a valid `YYYY-MM-DD` date. */
export function addDays(isoDate: string, days: number): string {
  return toIsoDate(new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * MS_PER_DAY));
}

/**
 * Whole calendar days from `fromIsoDate` to `toIsoDate` (negative when `to` is earlier).
 * Both are UTC midnights, so the difference is an exact multiple of a day; Math.round only
 * guards against floating-point noise.
 */
export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const from = Date.parse(`${fromIsoDate}T00:00:00Z`);
  const to = Date.parse(`${toIsoDate}T00:00:00Z`);
  return Math.round((to - from) / MS_PER_DAY);
}
