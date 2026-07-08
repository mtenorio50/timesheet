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
import { POST as workerCreate } from "../../src/app/api/entries/route";
import { GET as exportCsv } from "../../src/app/api/admin/export/route";

const EXPORT = "http://localhost:3000/api/admin/export";
const ENTRIES = "http://localhost:3000/api/entries";
const TODAY = todayInCompanyZone();

let adminToken: string;
let workerToken: string;

describe("pay-period CSV export", () => {
  beforeAll(async () => {
    await seedDatabase();
    await setAnchorDate(TODAY);
    ({ sessionToken: adminToken } = await signInAsSeededAdmin());
    ({ sessionToken: workerToken } = await createWorkerAndSignIn({
      name: "Export Worker",
      email: "export@rg.example",
      password: "worker-pass-12345",
    }));
    await workerCreate(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({ timeIn: "07:00", timeOut: "16:00" }),
      }),
    );
    await workerCreate(
      authedRequest(ENTRIES, workerToken, {
        method: "POST",
        body: JSON.stringify({ date: addDays(TODAY, 1), kind: "annual_leave" }),
      }),
    );
  });

  it("is admin-only", async () => {
    const response = await exportCsv(
      authedRequest(`${EXPORT}?period=current`, workerToken),
    );
    expect(response.status).toBe(403);
  });

  it("returns a CSV attachment with a header and one row per entry", async () => {
    const response = await exportCsv(
      authedRequest(`${EXPORT}?period=current`, adminToken),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain(
      `timesheet_${TODAY}_${addDays(TODAY, 13)}.csv`,
    );

    const csv = await response.text();
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("Employee,Email,Date,Earnings Rate,Units,Notes");
    // Two entries for the one worker: a worked day and an annual-leave day.
    const bodyLines = lines.slice(1);
    expect(bodyLines).toHaveLength(2);
    expect(bodyLines.some((l) => l.includes("Ordinary Hours,9"))).toBe(true);
    expect(bodyLines.some((l) => l.includes("Annual Leave,8"))).toBe(true);
    expect(bodyLines.every((l) => l.includes("export@rg.example"))).toBe(true);
  });

  it("exports the totals that match the dashboard hours", async () => {
    const csv = await (
      await exportCsv(authedRequest(`${EXPORT}?period=current`, adminToken))
    ).text();
    const unitsColumn = csv
      .trimEnd()
      .split("\r\n")
      .slice(1)
      .map((line) => Number(line.split(",")[4]));
    const total = unitsColumn.reduce((sum, units) => sum + units, 0);
    expect(total).toBe(17); // 9 worked + 8 annual leave
  });
});
