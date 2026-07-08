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
import { DELETE as deleteEntry } from "../../src/app/api/entries/[id]/route";
import { GET as getToday } from "../../src/app/api/entries/today/route";

const BASE = "http://localhost:3000/api/entries";
const TODAY = todayInCompanyZone();

let counter = 0;
async function freshWorker(): Promise<string> {
  counter += 1;
  const { sessionToken } = await createWorkerAndSignIn({
    name: `Worker ${counter}`,
    email: `worker${counter}@period.royalglass.example`,
    password: "correct-horse-period-1",
  });
  return sessionToken;
}

function post(token: string, body: object) {
  return createEntry(
    authedRequest(BASE, token, { method: "POST", body: JSON.stringify(body) }),
  );
}

describe("pay periods and the lock rule", () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  it("lets a worker log a past day that is still inside the current period", async () => {
    await setAnchorDate(addDays(TODAY, -3)); // current period: today-3 .. today+10
    const token = await freshWorker();
    const response = await post(token, {
      date: addDays(TODAY, -1),
      timeIn: "07:00",
      timeOut: "16:00",
    });
    expect(response.status).toBe(201);
  });

  it("locks a date that falls in a past pay period", async () => {
    await setAnchorDate(TODAY); // current period starts today; yesterday is period -1
    const token = await freshWorker();
    const response = await post(token, {
      date: addDays(TODAY, -1),
      timeIn: "07:00",
      timeOut: "16:00",
    });
    expect(response.status).toBe(403);
  });

  it("unlocks that same date once the anchor moves to include it", async () => {
    await setAnchorDate(addDays(TODAY, -1)); // current period now starts yesterday
    const token = await freshWorker();
    const response = await post(token, {
      date: addDays(TODAY, -1),
      timeIn: "07:00",
      timeOut: "16:00",
    });
    expect(response.status).toBe(201);
  });

  it("lets a worker delete their own current-period entry", async () => {
    await setAnchorDate(TODAY);
    const token = await freshWorker();
    const created = await (
      await post(token, { timeIn: "07:00", timeOut: "16:00" })
    ).json();

    const del = await deleteEntry(
      authedRequest(`${BASE}/${created.id}`, token, { method: "DELETE" }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(del.status).toBe(204);

    const today = await (
      await getToday(authedRequest(`${BASE}/today`, token))
    ).json();
    expect(today.entry).toBeNull();
  });

  it("returns the 14-day fortnight with a running total and lock flags", async () => {
    await setAnchorDate(TODAY);
    const token = await freshWorker();
    await post(token, { timeIn: "07:00", timeOut: "16:00" }); // today, 9h
    await post(token, {
      date: addDays(TODAY, 1),
      timeIn: "08:00",
      timeOut: "12:00",
    }); // +1 day, 4h

    const view = await (
      await getPeriod(authedRequest(`${BASE}?period=current`, token))
    ).json();

    expect(view.days).toHaveLength(14);
    expect(view.days[0].date).toBe(TODAY);
    expect(view.isCurrent).toBe(true);
    expect(view.totalHours).toBe(13);
    expect(view.days[0].locked).toBe(false);
  });

  it("shows every day of a past period as locked for the worker", async () => {
    await setAnchorDate(TODAY);
    const token = await freshWorker();
    const view = await (
      await getPeriod(authedRequest(`${BASE}?period=-1`, token))
    ).json();
    expect(view.isCurrent).toBe(false);
    expect(view.days.every((d: { locked: boolean }) => d.locked)).toBe(true);
  });
});
