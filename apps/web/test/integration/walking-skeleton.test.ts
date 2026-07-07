import { describe, it, expect, beforeAll } from "vitest";
import { signInAsSeededAdmin, seedDatabase, SEEDED_ADMIN } from "../helpers";
import { GET as currentUserRoute } from "../../src/app/api/me/route";
import { getAuth } from "../../src/lib/auth";

/**
 * Walking-skeleton tracer bullet: every layer connected.
 * Auth handler (HTTP) -> Better Auth -> Drizzle -> Postgres (PGlite in tests),
 * then the current-user endpoint resolves the session back out.
 */
describe("walking skeleton", () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  it("seeded admin signs in and the current-user endpoint returns their name and role", async () => {
    const { sessionToken } = await signInAsSeededAdmin();
    expect(sessionToken).toBeTruthy();

    const currentUserResponse = await currentUserRoute(
      new Request("http://localhost/api/me", {
        headers: { authorization: `Bearer ${sessionToken}` },
      }),
    );

    expect(currentUserResponse.status).toBe(200);
    const currentUser = await currentUserResponse.json();
    expect(currentUser.name).toBe(SEEDED_ADMIN.name);
    expect(currentUser.email).toBe(SEEDED_ADMIN.email);
    expect(currentUser.role).toBe("admin");
    expect(currentUser.active).toBe(true);
  });

  it("rejects sign-in with a wrong password", async () => {
    const auth = await getAuth();
    const signInResponse = await auth.handler(
      new Request("http://localhost/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: SEEDED_ADMIN.email,
          password: "definitely-not-the-password",
        }),
      }),
    );
    expect(signInResponse.status).toBe(401);
  });

  it("rejects an unauthenticated request to the current-user endpoint", async () => {
    const currentUserResponse = await currentUserRoute(
      new Request("http://localhost/api/me"),
    );
    expect(currentUserResponse.status).toBe(401);
  });

  it("exposes no sign-up endpoint (closed roster)", async () => {
    const auth = await getAuth();
    const signUpResponse = await auth.handler(
      new Request("http://localhost/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "intruder@example.com",
          password: "password123",
          name: "Intruder",
        }),
      }),
    );
    expect(signUpResponse.status).toBeGreaterThanOrEqual(400);
  });
});
