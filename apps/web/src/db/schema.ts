import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  doublePrecision,
  date,
  index,
  unique,
} from "drizzle-orm/pg-core";

// ---- Better Auth tables (user carries the admin plugin's role/ban fields) ----

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  role: text("role", { enum: ["worker", "admin"] })
    .default("worker")
    .notNull(),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    impersonatedBy: text("impersonated_by"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// ---- Company settings: singleton row (see CONTEXT.md) ----

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  anchorDate: date("anchor_date").notNull(),
  standardDayHours: doublePrecision("standard_day_hours").default(8).notNull(),
  breakDeductionEnabled: boolean("break_deduction_enabled")
    .default(false)
    .notNull(),
  reminderTime: text("reminder_time").default("17:00").notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// ---- Time entries: one row per worker per day (see CONTEXT.md) ----

export const entries = pgTable(
  "entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Calendar date "yyyy-mm-dd" in the company timezone; server-assigned.
    date: date("date").notNull(),
    kind: text("kind", {
      enum: ["worked", "annual_leave", "sick", "public_holiday", "unpaid"],
    })
      .default("worked")
      .notNull(),
    // Local wall-clock "HH:mm"; present for worked entries, null for leave.
    timeIn: text("time_in"),
    timeOut: text("time_out"),
    breakMinutes: integer("break_minutes"),
    notes: text("notes"),
    // Who last wrote the row (worker themselves, or an admin correcting it).
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique("entries_user_date_unq").on(table.userId, table.date),
    index("entries_user_id_idx").on(table.userId),
  ],
);

// ---- Expo push tokens for reminders (one device row per token) ----

export const pushTokens = pgTable(
  "push_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    // Company-zone calendar date this token was last reminded (idempotency).
    lastRemindedDate: date("last_reminded_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("push_tokens_user_id_idx").on(table.userId)],
);

export const schema = {
  user,
  session,
  account,
  verification,
  settings,
  entries,
  pushTokens,
};
