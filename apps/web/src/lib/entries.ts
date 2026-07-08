import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  computeWorkedHours,
  calendarDateInTimeZone,
  COMPANY_TIMEZONE,
  type TimeEntry,
} from "@timesheet/core";
import type { Database } from "../db";
import { entries } from "../db/schema";
import { getCompanySettings } from "./settings";
import { HttpError } from "./http";

type EntryRow = typeof entries.$inferSelect;

/** Payload validation at the boundary. Hours are never accepted from clients. */
const workedEntryInputSchema = z
  .object({
    timeIn: z.string(),
    timeOut: z.string(),
    breakMinutes: z.number().int().min(0).optional(),
    notes: z.string().max(2000).nullish(),
  })
  .strict();

export type WorkedEntryPayload = z.infer<typeof workedEntryInputSchema>;

export function parseWorkedEntryInput(body: unknown): WorkedEntryPayload {
  const parsed = workedEntryInputSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const location = firstIssue?.path.join(".") || "body";
    throw new HttpError(
      400,
      `Invalid entry (${location}): ${firstIssue?.message ?? "bad request"}. ` +
        "Send timeIn, timeOut, and optional breakMinutes/notes only.",
    );
  }
  return parsed.data;
}

/** Row -> domain TimeEntry, computing (never storing) hours. */
function toTimeEntry(row: EntryRow, breakDeductionEnabled: boolean): TimeEntry {
  const hours =
    row.kind === "worked" && row.timeIn && row.timeOut
      ? computeWorkedHours({
          timeIn: row.timeIn,
          timeOut: row.timeOut,
          breakMinutes: breakDeductionEnabled
            ? (row.breakMinutes ?? 0)
            : undefined,
        })
      : 0;
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    kind: row.kind,
    timeIn: row.timeIn,
    timeOut: row.timeOut,
    breakMinutes: row.breakMinutes,
    notes: row.notes,
    hours,
  };
}

export function todayInCompanyZone(now: Date = new Date()): string {
  return calendarDateInTimeZone(now, COMPANY_TIMEZONE);
}

async function findByUserAndDate(
  db: Database,
  userId: string,
  date: string,
): Promise<EntryRow | undefined> {
  const [row] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.date, date)))
    .limit(1);
  return row;
}

/** The signed-in worker's entry for a given day, or null. */
export async function getEntryForUserOnDate(
  db: Database,
  userId: string,
  date: string,
): Promise<TimeEntry | null> {
  const { breakDeductionEnabled } = await getCompanySettings(db);
  const row = await findByUserAndDate(db, userId, date);
  return row ? toTimeEntry(row, breakDeductionEnabled) : null;
}

/**
 * Fetch an entry by id, enforcing that the requester owns it.
 * Keeps one worker from ever reading another's row.
 */
export async function getOwnEntryById(
  db: Database,
  userId: string,
  entryId: string,
): Promise<TimeEntry> {
  const { breakDeductionEnabled } = await getCompanySettings(db);
  const [row] = await db
    .select()
    .from(entries)
    .where(eq(entries.id, entryId))
    .limit(1);
  if (!row || row.userId !== userId) {
    throw new HttpError(404, `Entry ${entryId} not found.`);
  }
  return toTimeEntry(row, breakDeductionEnabled);
}

function resolvedBreakMinutes(
  payload: WorkedEntryPayload,
  breakDeductionEnabled: boolean,
): number | null {
  if (!breakDeductionEnabled) return null;
  return payload.breakMinutes ?? 0;
}

/**
 * Create today's worked entry for the worker. The server assigns the date
 * (today in the company zone) — the client never supplies it. Rejects a
 * second entry for the same day.
 */
export async function createTodayWorkedEntry(
  db: Database,
  userId: string,
  payload: WorkedEntryPayload,
  now: Date = new Date(),
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const breakMinutes = resolvedBreakMinutes(
    payload,
    settings.breakDeductionEnabled,
  );

  // Validate the times up front so a bad range fails before we touch the db.
  computeWorkedHours({
    timeIn: payload.timeIn,
    timeOut: payload.timeOut,
    breakMinutes: breakMinutes ?? undefined,
  });

  const today = todayInCompanyZone(now);
  const existing = await findByUserAndDate(db, userId, today);
  if (existing) {
    throw new HttpError(
      409,
      `An entry for ${today} already exists. Edit it instead of creating another.`,
    );
  }

  const [inserted] = await db
    .insert(entries)
    .values({
      id: crypto.randomUUID(),
      userId,
      date: today,
      kind: "worked",
      timeIn: payload.timeIn,
      timeOut: payload.timeOut,
      breakMinutes,
      notes: payload.notes ?? null,
      updatedBy: userId,
    })
    .returning();
  return toTimeEntry(inserted!, settings.breakDeductionEnabled);
}

/**
 * Update one of the worker's own worked entries. Ownership is enforced;
 * another worker's entry is invisible (404).
 */
export async function updateOwnWorkedEntry(
  db: Database,
  userId: string,
  entryId: string,
  payload: WorkedEntryPayload,
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const [existing] = await db
    .select()
    .from(entries)
    .where(eq(entries.id, entryId))
    .limit(1);
  if (!existing || existing.userId !== userId) {
    throw new HttpError(404, `Entry ${entryId} not found.`);
  }

  const breakMinutes = resolvedBreakMinutes(
    payload,
    settings.breakDeductionEnabled,
  );
  computeWorkedHours({
    timeIn: payload.timeIn,
    timeOut: payload.timeOut,
    breakMinutes: breakMinutes ?? undefined,
  });

  const [updated] = await db
    .update(entries)
    .set({
      kind: "worked",
      timeIn: payload.timeIn,
      timeOut: payload.timeOut,
      breakMinutes,
      notes: payload.notes ?? null,
      updatedBy: userId,
    })
    .where(eq(entries.id, entryId))
    .returning();
  return toTimeEntry(updated!, settings.breakDeductionEnabled);
}
