import { describe, it, expect, beforeAll } from "vitest";
import { addDays } from "@timesheet/core";
import {
  seedDatabase,
  createWorkerAndSignIn,
  authedRequest,
  setAnchorDate,
} from "../helpers";
import { todayInCompanyZone } from "../../src/lib/entries";
import { GET as getPeriod, POST as createEntry } from "../../src/app/api/entries/route";
import { PATCH as patchEntry } from "../../src/app/api/entries/[id]/route";
import { GET as getToday } from "../../src/app/api/entries/today/route";

const BASE = "http://localhost:3000/api/entries";
const TODAY = todayInCompanyZone();

let n = 0;
async function freshWorker(): Promise<string> {
  n += 1;
  const { sessionToken } = await createWorkerAndSignIn({
    name: `Leave Worker ${n}`,
    email: `leave${n}@rg.example`,
    password: "correct-horse-leave-1",
  });
  return sessionToken;
}

function post(token: string, body: object) {
  return createEntry(
    authedRequest(BASE, token, { method: "POST", body: JSON.stringify(body) }),
  );
}

describe("leave entries", () => {
  beforeAll(async () => {
    await seedDatabase();
    await setAnchorDate(TODAY); // today starts the current period
  });

  it("marks a day as paid leave counting standard day hours", async () => {
    const token = await freshWorker();
    const response = await post(token, { kind: "annual_leave" });
    expect(response.status).toBe(201);
    const entry = await response.json();
    expect(entry.kind).toBe("annual_leave");
    expect(entry.timeIn).toBeNull();
    expect(entry.hours).toBe(8); // seeded standardDayHours
  });

  it("marks unpaid leave as zero hours", async () => {
    const token = await freshWorker();
    const entry = await (await post(token, { kind: "unpaid" })).json();
    expect(entry.hours).toBe(0);
  });

  it("rejects a leave entry that carries times", async () => {
    const token = await freshWorker();
    const response = await post(token, {
      kind: "sick",
      timeIn: "07:00",
      timeOut: "16:00",
    });
    expect(response.status).toBe(400);
  });

  it("rejects a worked entry tagged with a leave kind", async () => {
    const token = await freshWorker();
    const response = await post(token, {
      kind: "annual_leave",
      timeIn: "07:00",
      timeOut: "16:00",
    });
    expect(response.status).toBe(400);
  });

  it("replaces a worked day with leave via edit, leaving exactly one entry", async () => {
    const token = await freshWorker();
    const worked = await (
      await post(token, { timeIn: "07:00", timeOut: "16:00" })
    ).json();

    const patched = await patchEntry(
      authedRequest(`${BASE}/${worked.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ kind: "public_holiday" }),
      }),
      { params: Promise.resolve({ id: worked.id }) },
    );
    expect(patched.status).toBe(200);
    const leave = await patched.json();
    expect(leave.kind).toBe("public_holiday");
    expect(leave.hours).toBe(8);

    const today = await (
      await getToday(authedRequest(`${BASE}/today`, token))
    ).json();
    expect(today.entry.id).toBe(worked.id);
    expect(today.entry.kind).toBe("public_holiday");
  });

  it("rejects a second entry (409) on a day that already has one", async () => {
    const token = await freshWorker();
    await post(token, { kind: "sick" });
    const second = await post(token, { timeIn: "07:00", timeOut: "16:00" });
    expect(second.status).toBe(409);
  });

  it("counts paid leave in the fortnight total alongside worked hours", async () => {
    const token = await freshWorker();
    await post(token, { timeIn: "07:00", timeOut: "16:00" }); // 9h today
    await post(token, { date: addDays(TODAY, 1), kind: "annual_leave" }); // +8h

    const view = await (
      await getPeriod(authedRequest(`${BASE}?period=current`, token))
    ).json();
    expect(view.totalHours).toBe(17);
  });

  it("applies the lock rule to leave (no leave in a past period for a worker)", async () => {
    const token = await freshWorker();
    const response = await post(token, {
      date: addDays(TODAY, -1),
      kind: "sick",
    });
    expect(response.status).toBe(403);
  });
});
