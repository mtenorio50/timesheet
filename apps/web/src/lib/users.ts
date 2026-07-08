import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import type { CurrentUser } from "@timesheet/core";
import type { Database } from "../db";
import type { Auth } from "./auth";
import { user } from "../db/schema";
import { HttpError } from "./http";

const createUserSchema = z
  .object({
    name: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8, "password must be at least 8 characters"),
    role: z.enum(["worker", "admin"]).optional(),
  })
  .strict();

export type CreateUserPayload = z.infer<typeof createUserSchema>;

export function parseCreateUser(body: unknown): CreateUserPayload {
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(
      400,
      `Invalid user (${issue?.path.join(".") || "body"}): ${issue?.message ?? "bad request"}.`,
    );
  }
  return parsed.data;
}

function toSummary(row: {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean | null;
}): CurrentUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role === "admin" ? "admin" : "worker",
    active: !row.banned,
  };
}

export async function listUsers(db: Database): Promise<CurrentUser[]> {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .orderBy(asc(user.name));
  return rows.map(toSummary);
}

/** Create a roster account (worker by default). No self-signup exists. */
export async function createUserAccount(
  auth: Auth,
  db: Database,
  payload: CreateUserPayload,
): Promise<CurrentUser> {
  try {
    await auth.api.createUser({
      body: {
        name: payload.name,
        email: payload.email,
        password: payload.password,
        // Admin plugin types role as "admin" | "user"; our roles are stored verbatim.
        role: (payload.role ?? "worker") as "user",
      },
    });
  } catch (createError) {
    throw new HttpError(
      400,
      `Could not create ${payload.email}: ${(createError as Error).message}. ` +
        "The email may already be in use.",
    );
  }
  const [row] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .where(eq(user.email, payload.email))
    .limit(1);
  if (!row) {
    throw new HttpError(500, `Created ${payload.email} but could not read it back.`);
  }
  return toSummary(row);
}

/**
 * Activate or deactivate a user. Deactivation blocks sign-in (Better Auth
 * treats a banned user as unable to authenticate) but preserves their
 * historical entries for admin review and export.
 */
export async function setUserActive(
  db: Database,
  userId: string,
  active: boolean,
): Promise<CurrentUser> {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!existing) {
    throw new HttpError(404, `User ${userId} not found.`);
  }
  await db
    .update(user)
    .set({
      banned: !active,
      banReason: active ? null : "Deactivated by admin",
    })
    .where(eq(user.id, userId));
  const [updated] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return toSummary(updated!);
}
