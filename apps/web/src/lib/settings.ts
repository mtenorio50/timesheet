import { z } from "zod";
import { isValidCalendarDate, type CompanySettings } from "@timesheet/core";
import type { Database } from "../db";
import { settings } from "../db/schema";
import { HttpError } from "./http";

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

const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

const settingsUpdateSchema = z
  .object({
    anchorDate: z.string().refine(isValidCalendarDate, {
      message: "anchorDate must be a real yyyy-mm-dd date",
    }),
    standardDayHours: z.number().positive().max(24),
    breakDeductionEnabled: z.boolean(),
    reminderTime: z
      .string()
      .regex(TIME_OF_DAY, "reminderTime must be 24-hour HH:mm"),
  })
  .partial()
  .strict();

export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;

export function parseSettingsUpdate(body: unknown): SettingsUpdate {
  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(
      400,
      `Invalid settings (${issue?.path.join(".") || "body"}): ${issue?.message ?? "bad request"}.`,
    );
  }
  return parsed.data;
}

/** Apply a partial settings change to the singleton row and return the result. */
export async function updateCompanySettings(
  db: Database,
  change: SettingsUpdate,
): Promise<CompanySettings> {
  if (Object.keys(change).length > 0) {
    await db.update(settings).set(change);
  }
  return getCompanySettings(db);
}
