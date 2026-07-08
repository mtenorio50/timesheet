import { describe, it, expect } from "vitest";
import { timeOfDayInTimeZone, isReminderDue } from "../src/reminder";
import { COMPANY_TIMEZONE } from "../src/domain";

describe("timeOfDayInTimeZone", () => {
  it("gives the NZ wall-clock time for an instant", () => {
    // 2026-07-09 05:30 UTC -> 17:30 NZST
    const instant = new Date("2026-07-09T05:30:00Z");
    expect(timeOfDayInTimeZone(instant, COMPANY_TIMEZONE)).toBe("17:30");
  });
});

describe("isReminderDue", () => {
  // 2026-07-09 is a Thursday.
  it("is due at or after the reminder time on a weekday", () => {
    // 17:30 NZST Thursday, reminder 17:00
    expect(isReminderDue(new Date("2026-07-09T05:30:00Z"), "17:00")).toBe(true);
  });

  it("is not due before the reminder time", () => {
    // 16:30 NZST Thursday, reminder 17:00
    expect(isReminderDue(new Date("2026-07-09T04:30:00Z"), "17:00")).toBe(false);
  });

  it("is not due on weekends", () => {
    // 2026-07-11 is a Saturday; 18:00 NZST
    expect(isReminderDue(new Date("2026-07-11T06:00:00Z"), "17:00")).toBe(false);
  });
});
