/**
 * Reminder timing decision (pure). A reminder run is "due" on a weekday once
 * the company reminder time has passed in the company timezone. Combined with
 * per-day idempotency at the data layer, a scheduler may poll periodically and
 * only the first due run each weekday actually sends.
 */
import { calendarDateInTimeZone } from "./calendar";
import { COMPANY_TIMEZONE } from "./domain";

/** Wall-clock "HH:mm" at an instant, as seen in `timeZone`. */
export function timeOfDayInTimeZone(instant: Date, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  // en-GB gives "HH:mm" (with a rare "24:00" at midnight -> normalise).
  return formatter.format(instant).replace(/^24:/, "00:");
}

function weekdayInTimeZone(instant: Date, timeZone: string): number {
  const weekdayName = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(instant);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekdayName);
}

/** True on Mon–Fri once `reminderTime` (HH:mm) has passed in the company zone. */
export function isReminderDue(now: Date, reminderTime: string): boolean {
  const dayOfWeek = weekdayInTimeZone(now, COMPANY_TIMEZONE);
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
  if (!isWeekday) return false;
  return timeOfDayInTimeZone(now, COMPANY_TIMEZONE) >= reminderTime;
}

/** Today's calendar date in the company zone — the idempotency key for a run. */
export function reminderDateFor(now: Date): string {
  return calendarDateInTimeZone(now, COMPANY_TIMEZONE);
}
