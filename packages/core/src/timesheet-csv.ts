/**
 * Pay-period CSV for payroll hand-off.
 *
 * IMPORTANT (verified July 2026): Xero Payroll NZ has no native CSV timesheet
 * import. Timesheets reach Xero either via the Payroll NZ API (date /
 * earningsRateID / numberOfUnits) or via a bridge such as UpSheets, which
 * accepts a flexible CSV. This format targets both: one row per entry with an
 * employee identifier, a date, a Xero-style earnings-rate name, and units
 * (hours). The earnings-rate names and unit basis (Hours vs Days) MUST be
 * confirmed against the customer's actual Xero payroll setup before first use.
 */
import type { EntryKind } from "./entry";

export interface TimesheetCsvRow {
  employeeName: string;
  email: string;
  /** Calendar date "yyyy-mm-dd". */
  date: string;
  earningsRate: string;
  units: number;
  notes: string | null;
}

const EARNINGS_RATE: Record<EntryKind, string> = {
  worked: "Ordinary Hours",
  annual_leave: "Annual Leave",
  sick: "Sick Leave",
  public_holiday: "Public Holiday",
  unpaid: "Unpaid Leave",
};

export function earningsRateFor(kind: EntryKind): string {
  return EARNINGS_RATE[kind];
}

const CSV_HEADER = ["Employee", "Email", "Date", "Earnings Rate", "Units", "Notes"];

/** Quote a field only when it contains a comma, quote, or newline (RFC 4180). */
function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function csvLine(fields: string[]): string {
  return fields.map(csvField).join(",");
}

export function buildTimesheetCsv(rows: TimesheetCsvRow[]): string {
  const lines = [csvLine(CSV_HEADER)];
  for (const row of rows) {
    lines.push(
      csvLine([
        row.employeeName,
        row.email,
        row.date,
        row.earningsRate,
        String(row.units),
        row.notes ?? "",
      ]),
    );
  }
  // Trailing CRLF so the file ends on a line boundary (importer-friendly).
  return lines.join("\r\n") + "\r\n";
}
