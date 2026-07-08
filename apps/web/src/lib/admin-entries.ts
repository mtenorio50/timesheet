import { and, asc, gte, lte } from "drizzle-orm";
import {
  computeWorkedHours,
  leaveDayHours,
  isLeaveKind,
  currentPayPeriod,
  payPeriodByIndex,
  payPeriodDays,
  type TimeEntry,
  type PayPeriod,
  type CompanySettings,
} from "@timesheet/core";
import type { Database } from "../db";
import type { SessionUser } from "./auth";
import { entries, user } from "../db/schema";
import { getCompanySettings } from "./settings";
import { todayInCompanyZone } from "./entries";

type EntryRow = typeof entries.$inferSelect;

/** One day in an admin's per-worker view. */
export interface AdminDay {
  date: string;
  entry: TimeEntry | null;
  isWeekday: boolean;
  /** True when the last writer wasn't the worker themselves. */
  editedByAdmin: boolean;
}

export interface AdminWorkerPeriod {
  userId: string;
  name: string;
  email: string;
  active: boolean;
  days: AdminDay[];
  workedHours: number;
  leaveHours: number;
  /** Weekdays up to today with no entry — the gaps to chase before payroll. */
  missingWeekdays: number;
}

export interface AdminOverview {
  period: PayPeriod;
  isCurrent: boolean;
  workers: AdminWorkerPeriod[];
}

function isWeekdayDate(date: string): boolean {
  const [y, m, d] = date.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return dayOfWeek >= 1 && dayOfWeek <= 5;
}

function rowToTimeEntry(row: EntryRow, settings: CompanySettings): TimeEntry {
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

/**
 * Every worker's fortnight for admin review: per-day entries, worked vs paid
 * leave totals, gaps to chase, and which entries an admin has edited.
 * Deactivated workers appear only if they have an entry in the period.
 */
export async function getAdminOverview(
  db: Database,
  periodIndex: number | "current",
  now: Date = new Date(),
): Promise<AdminOverview> {
  const settings = await getCompanySettings(db);
  const current = currentPayPeriod(settings.anchorDate, now);
  const period =
    periodIndex === "current"
      ? current
      : payPeriodByIndex(periodIndex, settings.anchorDate);
  const today = todayInCompanyZone(now);
  const dates = payPeriodDays(period);

  const people = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      banned: user.banned,
    })
    .from(user)
    .orderBy(asc(user.name));

  const periodRows = await db
    .select()
    .from(entries)
    .where(and(gte(entries.date, period.start), lte(entries.date, period.end)));

  const rowsByUser = new Map<string, Map<string, EntryRow>>();
  for (const row of periodRows) {
    const forUser = rowsByUser.get(row.userId) ?? new Map<string, EntryRow>();
    forUser.set(row.date, row);
    rowsByUser.set(row.userId, forUser);
  }

  const workers: AdminWorkerPeriod[] = [];
  for (const person of people) {
    const forUser = rowsByUser.get(person.id) ?? new Map<string, EntryRow>();
    const hasEntries = forUser.size > 0;
    // Deactivated people show only where they have entries in this period.
    if (person.banned && !hasEntries) continue;

    let workedHours = 0;
    let leaveHours = 0;
    let missingWeekdays = 0;
    const days: AdminDay[] = dates.map((date) => {
      const row = forUser.get(date);
      const entry = row ? rowToTimeEntry(row, settings) : null;
      const isWeekday = isWeekdayDate(date);
      if (entry) {
        if (entry.kind === "worked") workedHours += entry.hours;
        else leaveHours += entry.hours;
      } else if (isWeekday && date <= today) {
        missingWeekdays += 1;
      }
      return {
        date,
        entry,
        isWeekday,
        editedByAdmin: Boolean(row && row.updatedBy && row.updatedBy !== row.userId),
      };
    });

    workers.push({
      userId: person.id,
      name: person.name,
      email: person.email,
      active: !person.banned,
      days,
      workedHours: Math.round(workedHours * 100) / 100,
      leaveHours: Math.round(leaveHours * 100) / 100,
      missingWeekdays,
    });
  }

  return { period, isCurrent: period.index === current.index, workers };
}
