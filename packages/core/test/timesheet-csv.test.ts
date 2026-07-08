import { describe, it, expect } from "vitest";
import { buildTimesheetCsv, earningsRateFor } from "../src/timesheet-csv";

describe("earningsRateFor", () => {
  it("maps entry kinds to Xero-style earnings rate names", () => {
    expect(earningsRateFor("worked")).toBe("Ordinary Hours");
    expect(earningsRateFor("annual_leave")).toBe("Annual Leave");
    expect(earningsRateFor("sick")).toBe("Sick Leave");
    expect(earningsRateFor("public_holiday")).toBe("Public Holiday");
    expect(earningsRateFor("unpaid")).toBe("Unpaid Leave");
  });
});

describe("buildTimesheetCsv", () => {
  it("writes a header and one row per entry (golden)", () => {
    const csv = buildTimesheetCsv([
      {
        employeeName: "Hemi Ropata",
        email: "hemi@rg.example",
        date: "2026-07-06",
        earningsRate: "Ordinary Hours",
        units: 9,
        notes: "Site A",
      },
      {
        employeeName: "Hemi Ropata",
        email: "hemi@rg.example",
        date: "2026-07-07",
        earningsRate: "Annual Leave",
        units: 8,
        notes: null,
      },
    ]);
    expect(csv).toBe(
      "Employee,Email,Date,Earnings Rate,Units,Notes\r\n" +
        "Hemi Ropata,hemi@rg.example,2026-07-06,Ordinary Hours,9,Site A\r\n" +
        "Hemi Ropata,hemi@rg.example,2026-07-07,Annual Leave,8,\r\n",
    );
  });

  it("escapes commas, quotes and newlines per RFC 4180", () => {
    const csv = buildTimesheetCsv([
      {
        employeeName: "Ropata, Hemi",
        email: "hemi@rg.example",
        date: "2026-07-06",
        earningsRate: "Ordinary Hours",
        units: 9,
        notes: 'Said "on site"\nlate start',
      },
    ]);
    const row = csv.split("\r\n")[1];
    expect(row).toBe(
      '"Ropata, Hemi",hemi@rg.example,2026-07-06,Ordinary Hours,9,"Said ""on site""\nlate start"',
    );
  });

  it("emits only the header when there are no entries", () => {
    expect(buildTimesheetCsv([])).toBe(
      "Employee,Email,Date,Earnings Rate,Units,Notes\r\n",
    );
  });
});
