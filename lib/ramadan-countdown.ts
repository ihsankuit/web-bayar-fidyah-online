/**
 * What the Ramadan countdown strip should say on a given day.
 *
 * Pure and driven by plain "YYYY-MM-DD" keys (Malaysia dates), so the page
 * can render it on the server and the browser can re-evaluate it as the days
 * go by without either side drifting on time zones.
 */

/** The countdown only appears this many days before Ramadan. */
export const COUNTDOWN_WINDOW_DAYS = 120;
/** Ramadan runs at most this many days. */
const RAMADAN_LENGTH_DAYS = 30;

export type RamadanStatus =
  | { kind: "before"; daysLeft: number; startKey: string }
  | { kind: "during"; day: number }
  | null;

function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Today's date in Malaysia (UTC+8) as "YYYY-MM-DD", whatever the device zone. */
export function malaysiaTodayKey(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * @param startKeys 1 Ramadan of the current and next year ("YYYY-MM-DD").
 *   Passing both lets the strip flip over by itself when Ramadan begins,
 *   even if the page was built days earlier.
 */
export function ramadanStatus(
  todayKey: string,
  startKeys: string[]
): RamadanStatus {
  const today = dayNumber(todayKey);
  const starts = [...startKeys].sort();

  // Inside Ramadan: the latest start that has already begun.
  const begun = starts.filter((k) => dayNumber(k) <= today).pop();
  if (begun) {
    const day = today - dayNumber(begun) + 1;
    if (day >= 1 && day <= RAMADAN_LENGTH_DAYS) return { kind: "during", day };
  }

  const upcoming = starts.find((k) => dayNumber(k) > today);
  if (!upcoming) return null;
  const daysLeft = dayNumber(upcoming) - today;
  if (daysLeft > COUNTDOWN_WINDOW_DAYS) return null;
  return { kind: "before", daysLeft, startKey: upcoming };
}

/** Midnight (00:00 Malaysia time) starting the given "YYYY-MM-DD", as a UTC ms timestamp. */
export function startOfDayMs(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - 8 * 3_600_000;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Whole days, hours, minutes and seconds in `ms`; zeros once it has passed. */
export function splitCountdown(ms: number): CountdownParts {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}
