/**
 * Calendar-date helpers. "Today" and all date decisions are made in the
 * company timezone (see CONTEXT.md), never the device's or server's local
 * zone. A calendar date is the string "yyyy-mm-dd".
 */

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar date at a given instant, as seen in `timeZone`. */
export function calendarDateInTimeZone(instant: Date, timeZone: string): string {
  // en-CA formats as yyyy-mm-dd, which is exactly the shape we store.
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(instant);
}

/** Parse a calendar date to its UTC-midnight instant (safe for day math). */
function toUtcMidnight(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year!, month! - 1, day!);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole calendar days from `from` to `to` (negative if `to` precedes `from`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / MS_PER_DAY);
}

/** The calendar date `offset` days after `date` (offset may be negative). */
export function addDays(date: string, offset: number): string {
  const shifted = new Date(toUtcMidnight(date) + offset * MS_PER_DAY);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidCalendarDate(candidate: string): boolean {
  if (!CALENDAR_DATE.test(candidate)) return false;
  const [year, month, day] = candidate.split("-").map(Number);
  const reconstructed = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    reconstructed.getUTCFullYear() === year &&
    reconstructed.getUTCMonth() === month! - 1 &&
    reconstructed.getUTCDate() === day
  );
}
