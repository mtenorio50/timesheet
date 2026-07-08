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
