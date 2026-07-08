import { describe, it, expect, beforeAll } from "vitest";
import { addDays } from "@timesheet/core";
import {
  seedDatabase,
  signInAsSeededAdmin,
  createWorkerAndSignIn,
  authedRequest,
  signInAs,
} from "../helpers";
import { todayInCompanyZone } from "../../src/lib/entries";
import {
  GET as listUsers,
  POST as createUser,
} from "../../src/app/api/admin/users/route";
import { PATCH as patchUser } from "../../src/app/api/admin/users/[id]/route";
import {
  GET as getSettings,
  PUT as putSettings,
} from "../../src/app/api/settings/route";
import { POST as createEntry } from "../../src/app/api/entries/route";

const USERS = "http://localhost:3000/api/admin/users";
const SETTINGS = "http://localhost:3000/api/settings";
const ENTRIES = "http://localhost:3000/api/entries";
const TODAY = todayInCompanyZone();

let adminToken: string;

describe("admin roster and settings", () => {
  beforeAll(async () => {
    await seedDatabase();
    ({ sessionToken: adminToken } = await signInAsSeededAdmin());
  });

  it("lets an admin create a worker who can then sign in", async () => {
    const response = await createUser(
      authedRequest(USERS, adminToken, {
        method: "POST",
        body: JSON.stringify({
          name: "New Hire",
          email: "newhire@rg.example",
          password: "worker-pass-12345",
        }),
      }),
    );
    expect(response.status).toBe(201);
    const created = await response.json();
    expect(created.role).toBe("worker");
    expect(created.active).toBe(true);

    // The new worker can authenticate.
    const { sessionToken } = await signInAs(
      "newhire@rg.example",
      "worker-pass-12345",
    );
    expect(sessionToken).toBeTruthy();
  });

  it("rejects roster access for non-admins", async () => {
    const { sessionToken } = await createWorkerAndSignIn({
      name: "Nosy",
      email: "nosy@rg.example",
      password: "worker-pass-12345",
    });
    const response = await listUsers(authedRequest(USERS, sessionToken));
    expect(response.status).toBe(403);
  });

  it("deactivates a user so they can no longer sign in", async () => {
    const created = await (
      await createUser(
        authedRequest(USERS, adminToken, {
          method: "POST",
          body: JSON.stringify({
            name: "Leaver",
            email: "leaver@rg.example",
            password: "worker-pass-12345",
          }),
        }),
      )
    ).json();

    const patched = await patchUser(
      authedRequest(`${USERS}/${created.id}`, adminToken, {
        method: "PATCH",
        body: JSON.stringify({ active: false }),
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).active).toBe(false);

    await expect(
      signInAs("leaver@rg.example", "worker-pass-12345"),
    ).rejects.toThrow();
  });

  it("rejects settings changes from non-admins but allows admins", async () => {
    const { sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Not Admin",
      email: "notadmin@rg.example",
      password: "worker-pass-12345",
    });
    const denied = await putSettings(
      authedRequest(SETTINGS, workerToken, {
        method: "PUT",
        body: JSON.stringify({ standardDayHours: 7.5 }),
      }),
    );
    expect(denied.status).toBe(403);

    const allowed = await putSettings(
      authedRequest(SETTINGS, adminToken, {
        method: "PUT",
        body: JSON.stringify({ standardDayHours: 7.5 }),
      }),
    );
    expect(allowed.status).toBe(200);
    expect((await allowed.json()).standardDayHours).toBe(7.5);
  });

  it("rejects an invalid settings value", async () => {
    const response = await putSettings(
      authedRequest(SETTINGS, adminToken, {
        method: "PUT",
        body: JSON.stringify({ reminderTime: "25:99" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("moves the lock boundary when the anchor date changes", async () => {
    const { sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Anchor Worker",
      email: "anchor@rg.example",
      password: "worker-pass-12345",
    });

    // Anchor = today: yesterday is a locked past period.
    await putSettings(
      authedRequest(SETTINGS, adminToken, {
        method: "PUT",
        body: JSON.stringify({ anchorDate: TODAY }),
      }),
    );
    const lockedTry = await createEntry(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({
          date: addDays(TODAY, -1),
          timeIn: "07:00",
          timeOut: "16:00",
        }),
      }),
    );
    expect(lockedTry.status).toBe(403);

    // Move anchor back a day: yesterday now falls in the current period.
    await putSettings(
      authedRequest(SETTINGS, adminToken, {
        method: "PUT",
        body: JSON.stringify({ anchorDate: addDays(TODAY, -1) }),
      }),
    );
    const unlockedTry = await createEntry(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({
          date: addDays(TODAY, -1),
          timeIn: "07:00",
          timeOut: "16:00",
        }),
      }),
    );
    expect(unlockedTry.status).toBe(201);
  });

  it("applies break deduction to computed hours when enabled", async () => {
    await putSettings(
      authedRequest(SETTINGS, adminToken, {
        method: "PUT",
        body: JSON.stringify({ breakDeductionEnabled: true, anchorDate: TODAY }),
      }),
    );
    const { sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Break Worker",
      email: "break@rg.example",
      password: "worker-pass-12345",
    });
    const response = await createEntry(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({
          timeIn: "07:00",
          timeOut: "16:00",
          breakMinutes: 30,
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect((await response.json()).hours).toBe(8.5);
  });

  it("rejects a break that is not shorter than the worked span", async () => {
    const { sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Bad Break",
      email: "badbreak@rg.example",
      password: "worker-pass-12345",
    });
    const response = await createEntry(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({
          timeIn: "08:00",
          timeOut: "09:00",
          breakMinutes: 60,
        }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
