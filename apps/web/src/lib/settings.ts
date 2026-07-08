import type { CompanySettings } from "@timesheet/core";
import type { Database } from "../db";
import { settings } from "../db/schema";

/**
 * Read the singleton company settings row. Boundary around the settings
 * table so callers work with the domain shape, not Drizzle rows.
 */
export async function getCompanySettings(
  db: Database,
): Promise<CompanySettings> {
  const [row] = await db.select().from(settings).limit(1);
  if (!row) {
    throw new Error(
      "Company settings row is missing. Run the seed before serving requests.",
    );
  }
  return {
    anchorDate: row.anchorDate,
    standardDayHours: row.standardDayHours,
    breakDeductionEnabled: row.breakDeductionEnabled,
    reminderTime: row.reminderTime,
  };
}
