/** All "today", pay-period, and lock decisions are made in this timezone (see CONTEXT.md). */
export const COMPANY_TIMEZONE = "Pacific/Auckland";

export const USER_ROLES = ["worker", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

/** Singleton company settings (see CONTEXT.md: Anchor Date, Standard Day Hours, Break Deduction, Reminder). */
export interface CompanySettings {
  /** ISO date (yyyy-mm-dd) the fortnight cycle counts from. */
  anchorDate: string;
  /** Hours a paid leave day represents. */
  standardDayHours: number;
  breakDeductionEnabled: boolean;
  /** Local wall-clock time (HH:mm) in COMPANY_TIMEZONE for the daily reminder. */
  reminderTime: string;
}

export const DEFAULT_SETTINGS: CompanySettings = {
  anchorDate: "2026-06-29",
  standardDayHours: 8,
  breakDeductionEnabled: false,
  reminderTime: "17:00",
};
