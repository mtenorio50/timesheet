/**
 * Pure hours computation for a worked day. Hours are always derived from
 * time in/out (and an optional unpaid break) — never stored or trusted from
 * a client. See CONTEXT.md: hours = (out − in) − break.
 */

export interface WorkedHoursInput {
  /** Local wall-clock start, "HH:mm". */
  timeIn: string;
  /** Local wall-clock end, "HH:mm". */
  timeOut: string;
  /** Unpaid break in minutes. Only meaningful when break deduction is on. */
  breakMinutes?: number;
}

const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutesSinceMidnight(timeOfDay: string): number {
  const match = TIME_OF_DAY.exec(timeOfDay);
  if (!match) {
    throw new Error(
      `Invalid time "${timeOfDay}": expected 24-hour "HH:mm" (e.g. "07:30").`,
    );
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function computeWorkedHours(input: WorkedHoursInput): number {
  const startMinutes = minutesSinceMidnight(input.timeIn);
  const endMinutes = minutesSinceMidnight(input.timeOut);

  if (endMinutes <= startMinutes) {
    throw new Error(
      `Time out (${input.timeOut}) must be after time in (${input.timeIn}).`,
    );
  }

  const breakMinutes = input.breakMinutes ?? 0;
  if (breakMinutes < 0) {
    throw new Error(`Break minutes (${breakMinutes}) cannot be negative.`);
  }

  const workedMinutes = endMinutes - startMinutes;
  if (breakMinutes >= workedMinutes) {
    throw new Error(
      `Break (${breakMinutes} min) must be shorter than the worked span (${workedMinutes} min).`,
    );
  }

  const paidMinutes = workedMinutes - breakMinutes;
  // Round to minute precision expressed as decimal hours.
  return Math.round((paidMinutes / 60) * 100) / 100;
}
