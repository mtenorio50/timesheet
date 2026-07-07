import { DEFAULT_SETTINGS } from "@timesheet/core";
import type { Database } from "./index";
import type { Auth } from "../lib/auth";
import { settings, user } from "./schema";
import { eq } from "drizzle-orm";

export interface SeedAdmin {
  name: string;
  email: string;
  password: string;
}

/**
 * Idempotent first-run seed: the singleton settings row and the initial
 * admin account. Safe to run repeatedly.
 */
export async function seedFirstRun(
  db: Database,
  auth: Auth,
  adminAccount: SeedAdmin,
): Promise<void> {
  const existingSettings = await db.select().from(settings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(settings).values({
      id: 1,
      anchorDate: DEFAULT_SETTINGS.anchorDate,
      standardDayHours: DEFAULT_SETTINGS.standardDayHours,
      breakDeductionEnabled: DEFAULT_SETTINGS.breakDeductionEnabled,
      reminderTime: DEFAULT_SETTINGS.reminderTime,
    });
  }

  const existingAdmin = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, adminAccount.email))
    .limit(1);
  if (existingAdmin.length === 0) {
    await auth.api.createUser({
      body: {
        name: adminAccount.name,
        email: adminAccount.email,
        password: adminAccount.password,
        role: "admin",
      },
    });
  }
}
