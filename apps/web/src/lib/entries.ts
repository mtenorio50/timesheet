import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  computeWorkedHours,
  leaveDayHours,
  isLeaveKind,
  LEAVE_KINDS,
  calendarDateInTimeZone,
  isValidCalendarDate,
  isDateLockedForWorker,
  currentPayPeriod,
  payPeriodByIndex,
  payPeriodDays,
  COMPANY_TIMEZONE,
  type TimeEntry,
  type EntryKind,
  type CompanySettings,
  type PayPeriodDay,
  type PayPeriodView,
} from "@timesheet/core";
import type { Database } from "../db";
import type { SessionUser } from "./auth";
import { entries, user } from "../db/schema";
import { getCompanySettings } from "./settings";
import { HttpError } from "./http";

type EntryRow = typeof entries.$inferSelect;

const notesField = z.string().max(2000).nullish();

/** A worked day carries times; kind defaults to "worked" when omitted. */
const workedShape = {
  kind: z.literal("worked").optional(),
  timeIn: z.string(),
  timeOut: z.string(),
  breakMinutes: z.number().int().min(0).optional(),
  notes: notesField,
};
/** A leave day carries a leave kind and no times. */
const leaveShape = {
  kind: z.enum(LEAVE_KINDS),
  notes: notesField,
};

const workedInputSchema = z.object(workedShape).strict();
const leaveInputSchema = z.object(leaveShape).strict();
/** PATCH payload: worked or leave (date comes from the existing row). */
const entryInputSchema = z.union([workedInputSchema, leaveInputSchema]);
/** POST payload: same, plus an optional target date (default today). */
const createEntrySchema = z.union([
  z.object({ ...workedShape, date: z.string().optional() }).strict(),
  z.object({ ...leaveShape, date: z.string().optional() }).strict(),
]);

export type EntryPayload = z.infer<typeof entryInputSchema>;
export type CreateEntryPayload = z.infer<typeof createEntrySchema>;

function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  const location = issue?.path.join(".") || "body";
  return `Invalid entry (${location}): ${issue?.message ?? "bad request"}.`;
}

const SHAPE_HINT =
  "Send either a worked day (timeIn, timeOut, optional breakMinutes/notes) " +
  "or a leave day (kind: annual_leave|sick|public_holiday|unpaid, optional notes).";

export function parseEntryInput(body: unknown): EntryPayload {
  const parsed = entryInputSchema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(400, `${firstIssueMessage(parsed.error)} ${SHAPE_HINT}`);
  }
  return parsed.data;
}

export function parseCreateEntryInput(body: unknown): CreateEntryPayload {
  const parsed = createEntrySchema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(400, `${firstIssueMessage(parsed.error)} ${SHAPE_HINT}`);
  }
  return parsed.data;
}

/** Row -> domain TimeEntry, computing (never storing) hours. */
function toTimeEntry(row: EntryRow, settings: CompanySettings): TimeEntry {
  let hours = 0;
  if (row.kind === "worked" && row.timeIn && row.timeOut) {
    hours = computeWorkedHours({
      timeIn: row.timeIn,
      timeOut: row.timeOut,
      breakMinutes: settings.breakDeductionEnabled
        ? (row.breakMinutes ?? 0)
        : undefined,
    });
  } else if (isLeaveKind(row.kind)) {
    hours = leaveDayHours(row.kind, settings.standardDayHours);
  }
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
  const settings = await getCompanySettings(db);
  const row = await findByUserAndDate(db, userId, date);
  return row ? toTimeEntry(row, settings) : null;
}

/** Fetch an entry by id, enforcing that the requester owns it (or is admin). */
export async function getOwnEntryById(
  db: Database,
  user: SessionUser,
  entryId: string,
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const row = await loadEntryVisibleTo(db, user, entryId);
  return toTimeEntry(row, settings);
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

interface EntryColumns {
  kind: EntryKind;
  timeIn: string | null;
  timeOut: string | null;
  breakMinutes: number | null;
  notes: string | null;
}

/**
 * Turn a validated payload into the row columns for a worked or leave day,
 * validating the worked time range up front. A day holds exactly one kind.
 */
function toEntryColumns(
  payload: EntryPayload,
  settings: CompanySettings,
): EntryColumns {
  if (!("timeIn" in payload)) {
    // Leave day: no times.
    return {
      kind: payload.kind,
      timeIn: null,
      timeOut: null,
      breakMinutes: null,
      notes: payload.notes ?? null,
    };
  }
  const breakMinutes = resolvedBreakMinutes(
    payload.breakMinutes,
    settings.breakDeductionEnabled,
  );
  computeWorkedHours({
    timeIn: payload.timeIn,
    timeOut: payload.timeOut,
    breakMinutes: breakMinutes ?? undefined,
  });
  return {
    kind: "worked",
    timeIn: payload.timeIn,
    timeOut: payload.timeOut,
    breakMinutes,
    notes: payload.notes ?? null,
  };
}

export async function createEntry(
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

  const columns = toEntryColumns(payload, settings);

  const existing = await findByUserAndDate(db, user.id, date);
  if (existing) {
    throw new HttpError(
      409,
      `An entry for ${date} already exists. Edit it to change worked time or leave.`,
    );
  }

  const [inserted] = await db
    .insert(entries)
    .values({
      id: crypto.randomUUID(),
      userId: user.id,
      date,
      updatedBy: user.id,
      ...columns,
    })
    .returning();
  return toTimeEntry(inserted!, settings);
}

/**
 * Admin creates an entry on behalf of a specific worker, in any period.
 * The acting admin is recorded as the last editor for accountability.
 */
export async function adminCreateEntryForUser(
  db: Database,
  admin: SessionUser,
  targetUserId: string,
  payload: CreateEntryPayload,
  now: Date = new Date(),
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const date = payload.date ?? todayInCompanyZone(now);
  if (!isValidCalendarDate(date)) {
    throw new HttpError(400, `Invalid date "${date}": expected "yyyy-mm-dd".`);
  }
  const [targetUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, targetUserId))
    .limit(1);
  if (!targetUser) {
    throw new HttpError(404, `Worker ${targetUserId} not found.`);
  }

  const columns = toEntryColumns(payload, settings);
  const existing = await findByUserAndDate(db, targetUserId, date);
  if (existing) {
    throw new HttpError(
      409,
      `${targetUserId} already has an entry for ${date}. Edit it instead.`,
    );
  }
  const [inserted] = await db
    .insert(entries)
    .values({
      id: crypto.randomUUID(),
      userId: targetUserId,
      date,
      updatedBy: admin.id,
      ...columns,
    })
    .returning();
  return toTimeEntry(inserted!, settings);
}

/** Edit an existing day, including switching it between worked and leave. */
export async function updateEntry(
  db: Database,
  user: SessionUser,
  entryId: string,
  payload: EntryPayload,
  now: Date = new Date(),
): Promise<TimeEntry> {
  const settings = await getCompanySettings(db);
  const existing = await loadEntryVisibleTo(db, user, entryId);
  assertCanWrite(user, existing.date, settings, now);

  const columns = toEntryColumns(payload, settings);
  const [updated] = await db
    .update(entries)
    .set({ ...columns, updatedBy: user.id })
    .where(eq(entries.id, entryId))
    .returning();
  return toTimeEntry(updated!, settings);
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
    const entry = row ? toTimeEntry(row, settings) : null;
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
