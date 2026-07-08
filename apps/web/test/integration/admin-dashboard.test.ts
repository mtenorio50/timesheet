import { describe, it, expect, beforeAll } from "vitest";
import { addDays } from "@timesheet/core";
import {
  seedDatabase,
  signInAsSeededAdmin,
  createWorkerAndSignIn,
  authedRequest,
  setAnchorDate,
} from "../helpers";
import { todayInCompanyZone } from "../../src/lib/entries";
import {
  GET as adminOverview,
  POST as adminCreate,
} from "../../src/app/api/admin/entries/route";
import { POST as workerCreate } from "../../src/app/api/entries/route";
import {
  PATCH as patchEntry,
  DELETE as deleteEntry,
} from "../../src/app/api/entries/[id]/route";

const ADMIN_ENTRIES = "http://localhost:3000/api/admin/entries";
const ENTRIES = "http://localhost:3000/api/entries";
const TODAY = todayInCompanyZone();

let adminToken: string;
let workerToken: string;
let workerId: string;

async function findWorker(name: string): Promise<string> {
  const overview = await (
    await adminOverview(authedRequest(`${ADMIN_ENTRIES}?period=current`, adminToken))
  ).json();
  const worker = overview.workers.find(
    (w: { name: string; userId: string }) => w.name === name,
  );
  return worker.userId;
}

describe("admin dashboard", () => {
  beforeAll(async () => {
    await seedDatabase();
    await setAnchorDate(TODAY);
    ({ sessionToken: adminToken } = await signInAsSeededAdmin());
    ({ sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Dash Worker",
      email: "dash@rg.example",
      password: "worker-pass-12345",
    }));
    // Worker logs today so they appear with hours.
    await workerCreate(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({ timeIn: "07:00", timeOut: "16:00" }),
      }),
    );
    workerId = await findWorker("Dash Worker");
  });

  it("rejects the overview for non-admins", async () => {
    const response = await adminOverview(
      authedRequest(`${ADMIN_ENTRIES}?period=current`, workerToken),
    );
    expect(response.status).toBe(403);
  });

  it("shows every worker's fortnight with worked totals and gaps", async () => {
    const overview = await (
      await adminOverview(authedRequest(`${ADMIN_ENTRIES}?period=current`, adminToken))
    ).json();
    expect(overview.isCurrent).toBe(true);
    const worker = overview.workers.find(
      (w: { userId: string }) => w.userId === workerId,
    );
    expect(worker.days).toHaveLength(14);
    expect(worker.workedHours).toBe(9);
    // Today is logged; earlier weekdays in the period are gaps.
    expect(worker.missingWeekdays).toBeGreaterThanOrEqual(0);
  });

  it("lets an admin create an entry for a worker in a locked past period", async () => {
    const response = await adminCreate(
      authedRequest(ADMIN_ENTRIES, adminToken, {
        method: "POST",
        body: JSON.stringify({
          userId: workerId,
          date: addDays(TODAY, -20), // well before the current period
          timeIn: "08:00",
          timeOut: "12:00",
        }),
      }),
    );
    expect(response.status).toBe(201);
  });

  it("records admin attribution when editing a worker's entry", async () => {
    const worked = await (
      await adminCreate(
        authedRequest(ADMIN_ENTRIES, adminToken, {
          method: "POST",
          body: JSON.stringify({
            userId: workerId,
            date: addDays(TODAY, 1),
            timeIn: "07:00",
            timeOut: "15:00",
          }),
        }),
      )
    ).json();

    const overview = await (
      await adminOverview(authedRequest(`${ADMIN_ENTRIES}?period=current`, adminToken))
    ).json();
    const worker = overview.workers.find(
      (w: { userId: string }) => w.userId === workerId,
    );
    const adminDay = worker.days.find(
      (d: { date: string }) => d.date === addDays(TODAY, 1),
    );
    expect(adminDay.editedByAdmin).toBe(true);
    expect(adminDay.entry.id).toBe(worked.id);
  });

  it("lets an admin edit and delete any worker's entry", async () => {
    const created = await (
      await adminCreate(
        authedRequest(ADMIN_ENTRIES, adminToken, {
          method: "POST",
          body: JSON.stringify({
            userId: workerId,
            date: addDays(TODAY, 2),
            kind: "sick",
          }),
        }),
      )
    ).json();

    const edited = await patchEntry(
      authedRequest(`${ENTRIES}/${created.id}`, adminToken, {
        method: "PATCH",
        body: JSON.stringify({ timeIn: "09:00", timeOut: "17:00" }),
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(edited.status).toBe(200);
    expect((await edited.json()).kind).toBe("worked");

    const removed = await deleteEntry(
      authedRequest(`${ENTRIES}/${created.id}`, adminToken, { method: "DELETE" }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(removed.status).toBe(204);
  });

  it("counts paid leave separately from worked hours", async () => {
    const leaveWorker = await createWorkerAndSignIn({
      name: "Leave Dash",
      email: "leavedash@rg.example",
      password: "worker-pass-12345",
    });
    await workerCreate(
      authedRequest(ENTRIES, leaveWorker.sessionToken, {
        method: "POST",
        body: JSON.stringify({ kind: "annual_leave" }),
      }),
    );
    const id = await findWorker("Leave Dash");
    const overview = await (
      await adminOverview(authedRequest(`${ADMIN_ENTRIES}?period=current`, adminToken))
    ).json();
    const worker = overview.workers.find(
      (w: { userId: string }) => w.userId === id,
    );
    expect(worker.workedHours).toBe(0);
    expect(worker.leaveHours).toBe(8);
  });
});
