import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";
import { bearer } from "better-auth/plugins/bearer";
import { expo } from "@better-auth/expo";
import type { UserRole } from "@timesheet/core";
import { getDb, type Database } from "../db";
import { schema } from "../db/schema";
import { sendEmail } from "./mailer";

export function createAuth(db: Database) {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      // Closed roster: accounts exist only when an admin creates them.
      disableSignUp: true,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Reset your Royal Glass Timesheet password",
          text: `Hi ${user.name},\n\nReset your password here: ${url}\n\nIf you didn't ask for this, ignore this email.`,
        });
      },
    },
    plugins: [
      admin({ defaultRole: "worker", adminRoles: ["admin"] }),
      bearer(),
      expo(),
    ],
    trustedOrigins: ["timesheet://", "exp://"],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let authPromise: Promise<Auth> | undefined;

export function getAuth(): Promise<Auth> {
  authPromise ??= getDb().then(createAuth);
  return authPromise;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

/**
 * Resolve the requester through the real auth HTTP pipeline so cookie
 * sessions (web) and bearer tokens (mobile) behave identically.
 */
export async function getSessionUser(
  request: Request,
): Promise<SessionUser | null> {
  const auth = await getAuth();
  const sessionResponse = await auth.handler(
    new Request(new URL("/api/auth/get-session", request.url), {
      headers: request.headers,
    }),
  );
  if (!sessionResponse.ok) return null;

  const sessionBody = (await sessionResponse.json()) as {
    user?: {
      id: string;
      name: string;
      email: string;
      role?: string | null;
      banned?: boolean | null;
    };
  } | null;
  const authUser = sessionBody?.user;
  if (!authUser) return null;

  return {
    id: authUser.id,
    name: authUser.name,
    email: authUser.email,
    role: authUser.role === "admin" ? "admin" : "worker",
    active: !authUser.banned,
  };
}
