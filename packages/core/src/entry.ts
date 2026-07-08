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
