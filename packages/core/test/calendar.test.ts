import { describe, it, expect } from "vitest";
import { calendarDateInTimeZone, isValidCalendarDate } from "../src/calendar";
import { COMPANY_TIMEZONE } from "../src/domain";

describe("calendarDateInTimeZone", () => {
  it("gives the NZ calendar date for a daytime UTC instant", () => {
    // 2026-07-08 02:00 UTC -> 14:00 NZST same day
    const instant = new Date("2026-07-08T02:00:00Z");
    expect(calendarDateInTimeZone(instant, COMPANY_TIMEZONE)).toBe("2026-07-08");
  });

  it("rolls over to the next NZ day when UTC is still on the previous day", () => {
    // 2026-07-07 13:00 UTC -> 01:00 NZST on 2026-07-08 (NZST = UTC+12 in July)
    const instant = new Date("2026-07-07T13:00:00Z");
    expect(calendarDateInTimeZone(instant, COMPANY_TIMEZONE)).toBe("2026-07-08");
  });

  it("respects NZ daylight time (UTC+13) in January", () => {
    // 2026-01-14 11:30 UTC -> 00:30 NZDT on 2026-01-15
    const instant = new Date("2026-01-14T11:30:00Z");
    expect(calendarDateInTimeZone(instant, COMPANY_TIMEZONE)).toBe("2026-01-15");
  });
});

describe("isValidCalendarDate", () => {
  it("accepts a well-formed date", () => {
    expect(isValidCalendarDate("2026-07-08")).toBe(true);
  });

  it("rejects nonsense", () => {
    expect(isValidCalendarDate("8/7/2026")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("")).toBe(false);
  });
});
