import {
  buildTimesheetCsv,
  earningsRateFor,
  type TimesheetCsvRow,
} from "@timesheet/core";
import type { Database } from "../db";
import { getAdminOverview } from "./admin-entries";

export interface PayPeriodExport {
  filename: string;
  csv: string;
}

/**
 * Build the pay-period CSV for payroll. One row per entry (worked or leave),
 * ordered by worker then date, using Xero-style earnings-rate names. See
 * timesheet-csv.ts for the important caveat about Xero NZ import routes.
 */
export async function buildPayPeriodExport(
  db: Database,
  periodIndex: number | "current",
  now: Date = new Date(),
): Promise<PayPeriodExport> {
  const overview = await getAdminOverview(db, periodIndex, now);

  const rows: TimesheetCsvRow[] = [];
  for (const worker of overview.workers) {
    for (const day of worker.days) {
      if (!day.entry) continue;
      rows.push({
        employeeName: worker.name,
        email: worker.email,
        date: day.date,
        earningsRate: earningsRateFor(day.entry.kind),
        units: day.entry.hours,
        notes: day.entry.notes,
      });
    }
  }

  return {
    filename: `timesheet_${overview.period.start}_${overview.period.end}.csv`,
    csv: buildTimesheetCsv(rows),
  };
}
