import { getDb } from "../src/db";
import { getAuth } from "../src/lib/auth";
import { seedFirstRun } from "../src/db/seed";
import { settings } from "../src/db/schema";

/** Point the fortnight cycle at a chosen anchor date, to exercise lock rules. */
export async function setAnchorDate(anchorDate: string): Promise<void> {
  const db = await getDb();
  await db.update(settings).set({ anchorDate });
}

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

/** Create a worker account (via the admin API) and sign in as them. */
export async function createWorkerAndSignIn(worker: {
  name: string;
  email: string;
  password: string;
}): Promise<{ sessionToken: string }> {
  const auth = await getAuth();
  await auth.api.createUser({
    body: {
      name: worker.name,
      email: worker.email,
      password: worker.password,
      // The admin plugin types role as "admin" | "user"; our custom "worker"
      // is stored verbatim at runtime. Cast keeps the domain role honest.
      role: "worker" as "user",
    },
  });
  return signInAs(worker.email, worker.password);
}

/** Authenticated fetch against a route handler using a bearer token. */
export function authedRequest(
  url: string,
  sessionToken: string,
  init: RequestInit = {},
): Request {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${sessionToken}`);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return new Request(url, { ...init, headers });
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
