import { describe, it, expect, beforeAll } from "vitest";
import {
  seedDatabase,
  createWorkerAndSignIn,
  authedRequest,
} from "../helpers";
import { todayInCompanyZone } from "../../src/lib/entries";
import { POST as createEntry } from "../../src/app/api/entries/route";
import { GET as getToday } from "../../src/app/api/entries/today/route";
import {
  GET as getEntryById,
  PATCH as patchEntry,
} from "../../src/app/api/entries/[id]/route";

const BASE = "http://localhost:3000/api/entries";

function idContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

let workerToken: string;

describe("worker daily entry", () => {
  beforeAll(async () => {
    await seedDatabase();
    ({ sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Wiremu Worker",
      email: "wiremu@test.royalglass.example",
      password: "correct-horse-worker-1",
    }));
  });

  it("creates today's entry and computes hours from time in/out", async () => {
    const response = await createEntry(
      authedRequest(BASE, workerToken, {
        method: "POST",
        body: JSON.stringify({
          timeIn: "07:00",
          timeOut: "16:00",
          notes: "Site A glazing",
        }),
      }),
    );
    expect(response.status).toBe(201);
    const created = await response.json();
    expect(created.hours).toBe(9);
    expect(created.date).toBe(todayInCompanyZone());
    expect(created.kind).toBe("worked");
    expect(created.notes).toBe("Site A glazing");
  });

  it("returns today's entry for the signed-in worker", async () => {
    const response = await getToday(authedRequest(`${BASE}/today`, workerToken));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.date).toBe(todayInCompanyZone());
    expect(body.entry).not.toBeNull();
    expect(body.entry.hours).toBe(9);
  });

  it("rejects a second entry for the same day", async () => {
    const response = await createEntry(
      authedRequest(BASE, workerToken, {
        method: "POST",
        body: JSON.stringify({ timeIn: "08:00", timeOut: "12:00" }),
      }),
    );
    expect(response.status).toBe(409);
  });

  it("rejects time out that is not after time in", async () => {
    const { sessionToken } = await createWorkerAndSignIn({
      name: "Reversed Times",
      email: "reversed@test.royalglass.example",
      password: "correct-horse-worker-2",
    });
    const response = await createEntry(
      authedRequest(BASE, sessionToken, {
        method: "POST",
        body: JSON.stringify({ timeIn: "16:00", timeOut: "07:00" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a client-supplied hours value (hours are derived)", async () => {
    const { sessionToken } = await createWorkerAndSignIn({
      name: "Hours Faker",
      email: "faker@test.royalglass.example",
      password: "correct-horse-worker-3",
    });
    const response = await createEntry(
      authedRequest(BASE, sessionToken, {
        method: "POST",
        body: JSON.stringify({ timeIn: "07:00", timeOut: "16:00", hours: 99 }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects an unauthenticated create", async () => {
    const response = await createEntry(
      new Request(BASE, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ timeIn: "07:00", timeOut: "16:00" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("updates the worker's own entry", async () => {
    const today = await (
      await getToday(authedRequest(`${BASE}/today`, workerToken))
    ).json();
    const entryId = today.entry.id;

    const response = await patchEntry(
      authedRequest(`${BASE}/${entryId}`, workerToken, {
        method: "PATCH",
        body: JSON.stringify({ timeIn: "07:00", timeOut: "15:30" }),
      }),
      idContext(entryId),
    );
    expect(response.status).toBe(200);
    const updated = await response.json();
    expect(updated.hours).toBe(8.5);
  });

  it("keeps one worker from reading or writing another worker's entry", async () => {
    const { sessionToken: otherToken } = await createWorkerAndSignIn({
      name: "Other Worker",
      email: "other@test.royalglass.example",
      password: "correct-horse-worker-4",
    });
    const otherCreated = await (
      await createEntry(
        authedRequest(BASE, otherToken, {
          method: "POST",
          body: JSON.stringify({ timeIn: "06:00", timeOut: "14:00" }),
        }),
      )
    ).json();
    const otherEntryId = otherCreated.id;

    const readResponse = await getEntryById(
      authedRequest(`${BASE}/${otherEntryId}`, workerToken),
      idContext(otherEntryId),
    );
    expect(readResponse.status).toBe(404);

    const writeResponse = await patchEntry(
      authedRequest(`${BASE}/${otherEntryId}`, workerToken, {
        method: "PATCH",
        body: JSON.stringify({ timeIn: "07:00", timeOut: "16:00" }),
      }),
      idContext(otherEntryId),
    );
    expect(writeResponse.status).toBe(404);
  });
});
