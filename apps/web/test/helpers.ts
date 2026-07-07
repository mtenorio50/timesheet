import { getDb } from "../src/db";
import { getAuth } from "../src/lib/auth";
import { seedFirstRun } from "../src/db/seed";

export const SEEDED_ADMIN = {
  name: "Test Admin",
  email: "admin@test.royalglass.example",
  password: "correct-horse-battery",
};

export async function seedDatabase(): Promise<void> {
  const db = await getDb();
  const auth = await getAuth();
  await seedFirstRun(db, auth, SEEDED_ADMIN);
}

/**
 * Signs in through the real auth HTTP handler and returns the bearer session
 * token (the same one the mobile app would store).
 */
export async function signInAsSeededAdmin(): Promise<{ sessionToken: string }> {
  return signInAs(SEEDED_ADMIN.email, SEEDED_ADMIN.password);
}

export async function signInAs(
  email: string,
  password: string,
): Promise<{ sessionToken: string }> {
  const auth = await getAuth();
  const signInResponse = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  );
  if (!signInResponse.ok) {
    throw new Error(
      `Sign-in failed for ${email}: ${signInResponse.status} ${await signInResponse.text()}`,
    );
  }
  const sessionToken = signInResponse.headers.get("set-auth-token");
  if (!sessionToken) {
    throw new Error(
      "Sign-in succeeded but no set-auth-token header was returned; is the bearer plugin enabled?",
    );
  }
  return { sessionToken };
}
