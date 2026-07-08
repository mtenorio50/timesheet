/**
 * Fortnightly pay-period math (see CONTEXT.md). Pure and calendar-date based:
 * periods are 14-day windows counted from the admin-configured Anchor Date.
 * Day arithmetic uses UTC midnights so it is immune to DST; only the notion
 * of "today" is timezone-sensitive, and that is resolved via the company
 * timezone before any period math runs.
 */
import { addDays, daysBetween, calendarDateInTimeZone } from "./calendar";
import { COMPANY_TIMEZONE } from "./domain";
import type { TimeEntry } from "./entry";

export const PAY_PERIOD_LENGTH_DAYS = 14;

export interface PayPeriod {
  /** 0 = the fortnight starting on the anchor; negative before it. */
  index: number;
  /** First calendar date of the fortnight, inclusive. */
  start: string;
  /** Last calendar date of the fortnight, inclusive. */
  end: string;
}

function periodFromIndex(index: number, anchorDate: string): PayPeriod {
  const start = addDays(anchorDate, index * PAY_PERIOD_LENGTH_DAYS);
  const end = addDays(start, PAY_PERIOD_LENGTH_DAYS - 1);
  return { index, start, end };
}

/** The pay period that contains `date`. */
export function payPeriodForDate(date: string, anchorDate: string): PayPeriod {
  const dayOffset = daysBetween(anchorDate, date);
  const index = Math.floor(dayOffset / PAY_PERIOD_LENGTH_DAYS);
  return periodFromIndex(index, anchorDate);
}

/** The pay period containing today, evaluated in the company timezone. */
export function currentPayPeriod(
  anchorDate: string,
  now: Date = new Date(),
): PayPeriod {
  const today = calendarDateInTimeZone(now, COMPANY_TIMEZONE);
  return payPeriodForDate(today, anchorDate);
}

/** Resolve a period by index, or the current one when index is omitted. */
export function payPeriodByIndex(
  index: number,
  anchorDate: string,
): PayPeriod {
  return periodFromIndex(index, anchorDate);
}

/** All 14 calendar dates of the fortnight, in order. */
export function payPeriodDays(period: PayPeriod): string[] {
  return Array.from({ length: PAY_PERIOD_LENGTH_DAYS }, (_, offset) =>
    addDays(period.start, offset),
  );
}

export function isDateInPeriod(date: string, period: PayPeriod): boolean {
  return date >= period.start && date <= period.end;
}

/** One day of a fortnight view: its entry (if any) and whether it's writable. */
export interface PayPeriodDay {
  date: string;
  entry: TimeEntry | null;
  /** True when the signed-in worker cannot write this day. */
  locked: boolean;
}

/** A worker's fortnight: all 14 days, the running total, and which period. */
export interface PayPeriodView {
  period: PayPeriod;
  isCurrent: boolean;
  days: PayPeriodDay[];
  totalHours: number;
}

/**
 * A worker may only write to dates in the current pay period. Anything
 * outside it — past (locked) or a future fortnight — is read-only for them.
 */
export function isDateLockedForWorker(
  date: string,
  anchorDate: string,
  now: Date = new Date(),
): boolean {
  return !isDateInPeriod(date, currentPayPeriod(anchorDate, now));
}
