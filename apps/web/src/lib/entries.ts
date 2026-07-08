import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  computeWorkedHours,
  calendarDateInTimeZone,
  isValidCalendarDate,
  isDateLockedForWorker,
  currentPayPeriod,
  payPeriodByIndex,
  payPeriodDays,
  COMPANY_TIMEZONE,
  type TimeEntry,
  type CompanySettings,
  type PayPeriodDay,
  type PayPeriodView,
} from "@timesheet/core";
import type { Database } from "../db";
import type { SessionUser } from "./auth";
import { entries } from "../db/schema";
import { getCompanySettings } from "./settings";
import { HttpError } from "./http";

type EntryRow = typeof entries.$inferSelect;

const workedFields = {
  timeIn: z.string(),
  timeOut: z.string(),
  breakMinutes: z.number().int().min(0).optional(),
  notes: z.string().max(2000).nullish(),
};

/** PATCH payload: worked fields only (the date comes from the existing row). */
const workedEntryInputSchema = z.object(workedFields).strict();
/** POST payload: worked fields plus an optional target date (default today). */
const createEntrySchema = z
  .object({ ...workedFields, date: z.string().optional() })
  .strict();

export type WorkedEntryPayload = z.infer<typeof workedEntryInputSchema>;
export type CreateEntryPayload = z.infer<typeof createEntrySchema>;

function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  const location = issue?.path.join(".") || "body";
  return `Invalid entry (${location}): ${issue?.message ?? "bad request"}.`;
}

export function parseWorkedEntryInput(body: unknown): WorkedEntryPayload {
  const parsed = workedEntryInputSchema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(
      400,
      `${firstIssueMessage(parsed.error)} Send timeIn, timeOut, and optional breakMinutes/notes only.`,
    );
  }
  return parsed.data;
}

export function parseCreateEntryInput(body: unknown): CreateEntryPayload {
  const parsed = createEntrySchema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(
      400,
      `${firstIssueMessage(parsed.error)} Send timeIn, timeOut, optional date/breakMinutes/notes only.`,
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

/** Workers may only write inside the current pay period; admins anywhere. */
function assertCanWrite(
  user: SessionUser,
  date: string,
  settings: CompanySettings,
  now: Date,
): void {
  if (user.role === "admin") return;
  if (isDateLockedForWorker(date, settings.anchorDate, now)) {
    throw new HttpError(
      403,
      `${date} is outside the current pay period and is locked. Ask an admin to change it.`,
    );
  }
}

function resolvedBreakMinutes(
  breakMinutes: number | undefined,
  breakDeductionEnabled: boolean,
): number | null {
  if (!breakDeductionEnabled) return null;
  return breakMinutes ?? 0;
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

export async function getEntryForUserOnDate(
  db: Database,
  userId: string,
  date: string,
): Promise<TimeEntry | null> {
  const { breakDeductionEnabled } = await getCompanySettings(db);
  const row = await findByUserAndDate(db, userId, date);
  return row ? toTimeEntry(row, breakDeductionEnabled) : null;
}

/** Fetch an entry by id, enforcing that the requester owns it (or is admin). */
export async function getOwnEntryById(
  db: Database,
  user: SessionUser,
  entryId: string,
): Promise<TimeEntry> {
  const { breakDeductionEnabled } = await getCompanySettings(db);
  const row = await loadEntryVisibleTo(db, user, entryId);
  return toTimeEntry(row, breakDeductionEnabled);
}

async function loadEntryVisibleTo(
  db: Database,
  user: SessionUser,
  entryId: string,
): Promise<EntryRow> {
  const [row] = await db
    .select()
    .from(entries)
    .where(eq(entries.id, entryId))
    .limit(1);
  if (!row || (user.role !== "admin" && row.userId !== user.id)) {
    throw new HttpError(404, `Entry ${entryId} not found.`);
  }
  return row;
}

export async function createWorkedEntry(
  db: Database,
  user: SessionUser,
  payload: CreateEntryPayload,
  now: Date = new Date(),
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const date = payload.date ?? todayInCompanyZone(now);
  if (!isValidCalendarDate(date)) {
    throw new HttpError(400, `Invalid date "${date}": expected "yyyy-mm-dd".`);
  }
  assertCanWrite(user, date, settings, now);

  const breakMinutes = resolvedBreakMinutes(
    payload.breakMinutes,
    settings.breakDeductionEnabled,
  );
  computeWorkedHours({
    timeIn: payload.timeIn,
    timeOut: payload.timeOut,
    breakMinutes: breakMinutes ?? undefined,
  });

  const existing = await findByUserAndDate(db, user.id, date);
  if (existing) {
    throw new HttpError(
      409,
      `An entry for ${date} already exists. Edit it instead of creating another.`,
    );
  }

  const [inserted] = await db
    .insert(entries)
    .values({
      id: crypto.randomUUID(),
      userId: user.id,
      date,
      kind: "worked",
      timeIn: payload.timeIn,
      timeOut: payload.timeOut,
      breakMinutes,
      notes: payload.notes ?? null,
      updatedBy: user.id,
    })
    .returning();
  return toTimeEntry(inserted!, settings.breakDeductionEnabled);
}

export async function updateOwnWorkedEntry(
  db: Database,
  user: SessionUser,
  entryId: string,
  payload: WorkedEntryPayload,
  now: Date = new Date(),
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const existing = await loadEntryVisibleTo(db, user, entryId);
  assertCanWrite(user, existing.date, settings, now);

  const breakMinutes = resolvedBreakMinutes(
    payload.breakMinutes,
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
      updatedBy: user.id,
    })
    .where(eq(entries.id, entryId))
    .returning();
  return toTimeEntry(updated!, settings.breakDeductionEnabled);
}

export async function deleteOwnEntry(
  db: Database,
  user: SessionUser,
  entryId: string,
  now: Date = new Date(),
): Promise<void> {
  const settings = await getCompanySettings(db);
  const existing = await loadEntryVisibleTo(db, user, entryId);
  assertCanWrite(user, existing.date, settings, now);
  await db.delete(entries).where(eq(entries.id, entryId));
}

/**
 * Assemble a worker's fortnight view: every day of the period with its entry
 * (if any), whether the worker can edit it, and the running total.
 */
export async function getPayPeriodView(
  db: Database,
  user: SessionUser,
  periodIndex: number | "current",
  now: Date = new Date(),
): Promise<PayPeriodView> {
  const settings = await getCompanySettings(db);
  const current = currentPayPeriod(settings.anchorDate, now);
  const period =
    periodIndex === "current"
      ? current
      : payPeriodByIndex(periodIndex, settings.anchorDate);

  const rows = await db
    .select()
    .from(entries)
    .where(eq(entries.userId, user.id));
  const byDate = new Map(rows.map((row) => [row.date, row]));

  let totalHours = 0;
  const days: PayPeriodDay[] = payPeriodDays(period).map((date) => {
    const row = byDate.get(date);
    const entry = row
      ? toTimeEntry(row, settings.breakDeductionEnabled)
      : null;
    if (entry) totalHours += entry.hours;
    const locked =
      user.role !== "admin" &&
      isDateLockedForWorker(date, settings.anchorDate, now);
    return { date, entry, locked };
  });

  return {
    period,
    isCurrent: period.index === current.index,
    days,
    totalHours: Math.round(totalHours * 100) / 100,
  };
}
