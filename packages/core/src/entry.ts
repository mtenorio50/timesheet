/**
 * Shared shapes for a Time Entry (see CONTEXT.md). Slice 02 handles the
 * "worked" kind only; leave kinds are declared here for the model but are
 * introduced behaviourally in a later slice.
 */

export const ENTRY_KINDS = [
  "worked",
  "annual_leave",
  "sick",
  "public_holiday",
  "unpaid",
] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const LEAVE_KINDS = [
  "annual_leave",
  "sick",
  "public_holiday",
  "unpaid",
] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number];

export function isLeaveKind(kind: string): kind is LeaveKind {
  return (LEAVE_KINDS as readonly string[]).includes(kind);
}

/**
 * Hours a leave day counts toward totals and payroll: paid leave is the
 * company Standard Day Hours; unpaid is zero (see CONTEXT.md).
 */
export function leaveDayHours(
  kind: EntryKind,
  standardDayHours: number,
): number {
  if (!isLeaveKind(kind)) {
    throw new Error(`${kind} is not a leave kind; it has no leave-day hours.`);
  }
  return kind === "unpaid" ? 0 : standardDayHours;
}

/** One worker's record for one calendar day. */
export interface TimeEntry {
  id: string;
  userId: string;
  /** Calendar date "yyyy-mm-dd" in the company timezone. */
  date: string;
  kind: EntryKind;
  /** "HH:mm"; present for worked entries, null for leave. */
  timeIn: string | null;
  timeOut: string | null;
  breakMinutes: number | null;
  notes: string | null;
  /** Derived, never persisted from client input. */
  hours: number;
}

/** Payload a worker sends to create or update a worked entry. */
export interface WorkedEntryInput {
  timeIn: string;
  timeOut: string;
  breakMinutes?: number;
  notes?: string | null;
}
