import { describe, it, expect } from "vitest";
import { leaveDayHours, isLeaveKind } from "../src/entry";

describe("leaveDayHours", () => {
  it("counts paid leave as the standard day hours", () => {
    expect(leaveDayHours("annual_leave", 8)).toBe(8);
    expect(leaveDayHours("sick", 7.5)).toBe(7.5);
    expect(leaveDayHours("public_holiday", 8)).toBe(8);
  });

  it("counts unpaid leave as zero", () => {
    expect(leaveDayHours("unpaid", 8)).toBe(0);
  });

  it("refuses to treat a worked day as leave", () => {
    expect(() => leaveDayHours("worked", 8)).toThrow(/leave/i);
  });
});

describe("isLeaveKind", () => {
  it("recognises leave kinds and rejects worked", () => {
    expect(isLeaveKind("annual_leave")).toBe(true);
    expect(isLeaveKind("unpaid")).toBe(true);
    expect(isLeaveKind("worked")).toBe(false);
  });
});
