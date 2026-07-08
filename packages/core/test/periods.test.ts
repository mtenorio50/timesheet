import { describe, it, expect } from "vitest";
import {
  payPeriodForDate,
  currentPayPeriod,
  payPeriodDays,
  isDateInPeriod,
  isDateLockedForWorker,
  PAY_PERIOD_LENGTH_DAYS,
} from "../src/periods";

const ANCHOR = "2026-06-29"; // a Monday

describe("payPeriodForDate", () => {
  it("puts the anchor date in period 0 starting on the anchor", () => {
    const period = payPeriodForDate("2026-06-29", ANCHOR);
    expect(period.index).toBe(0);
    expect(period.start).toBe("2026-06-29");
    expect(period.end).toBe("2026-07-12");
  });

  it("keeps the last day of the fortnight in the same period", () => {
    expect(payPeriodForDate("2026-07-12", ANCHOR).index).toBe(0);
  });

  it("rolls to period 1 on day 15", () => {
    const period = payPeriodForDate("2026-07-13", ANCHOR);
    expect(period.index).toBe(1);
    expect(period.start).toBe("2026-07-13");
    expect(period.end).toBe("2026-07-26");
  });

  it("gives a negative index for dates before the anchor", () => {
    expect(payPeriodForDate("2026-06-28", ANCHOR).index).toBe(-1);
    expect(payPeriodForDate("2026-06-16", ANCHOR).start).toBe("2026-06-15");
  });
});

describe("payPeriodDays", () => {
  it("lists all 14 days of the fortnight", () => {
    const days = payPeriodDays(payPeriodForDate("2026-06-29", ANCHOR));
    expect(days).toHaveLength(PAY_PERIOD_LENGTH_DAYS);
    expect(days[0]).toBe("2026-06-29");
    expect(days[13]).toBe("2026-07-12");
  });
});

describe("isDateInPeriod", () => {
  it("includes boundaries and excludes outside", () => {
    const period = payPeriodForDate("2026-06-29", ANCHOR);
    expect(isDateInPeriod("2026-06-29", period)).toBe(true);
    expect(isDateInPeriod("2026-07-12", period)).toBe(true);
    expect(isDateInPeriod("2026-07-13", period)).toBe(false);
    expect(isDateInPeriod("2026-06-28", period)).toBe(false);
  });
});

describe("currentPayPeriod (today in NZ)", () => {
  it("selects the period containing today in Pacific/Auckland", () => {
    // 2026-07-08 21:00 UTC -> 2026-07-09 09:00 NZST -> period 0
    const now = new Date("2026-07-08T21:00:00Z");
    const period = currentPayPeriod(ANCHOR, now);
    expect(period.index).toBe(0);
    expect(period.start).toBe("2026-06-29");
  });

  it("uses NZ midnight rollover, not UTC", () => {
    // 2026-07-12 12:30 UTC -> 2026-07-13 00:30 NZST -> period 1 already
    const now = new Date("2026-07-12T12:30:00Z");
    expect(currentPayPeriod(ANCHOR, now).index).toBe(1);
  });
});

describe("isDateLockedForWorker", () => {
  const now = new Date("2026-07-08T21:00:00Z"); // today NZ = 2026-07-09, period 0

  it("does not lock a date in the current period", () => {
    expect(isDateLockedForWorker("2026-07-09", ANCHOR, now)).toBe(false);
    expect(isDateLockedForWorker("2026-07-01", ANCHOR, now)).toBe(false);
  });

  it("locks a date in a past period", () => {
    expect(isDateLockedForWorker("2026-06-20", ANCHOR, now)).toBe(true);
  });

  it("treats a future period as not writable (locked for the worker)", () => {
    expect(isDateLockedForWorker("2026-07-20", ANCHOR, now)).toBe(true);
  });
});
