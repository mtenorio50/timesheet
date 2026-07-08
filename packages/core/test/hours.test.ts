import { describe, it, expect } from "vitest";
import { computeWorkedHours } from "../src/hours";

describe("computeWorkedHours", () => {
  it("returns the difference between time out and time in as decimal hours", () => {
    expect(computeWorkedHours({ timeIn: "07:00", timeOut: "16:00" })).toBe(9);
  });

  it("handles half hours to minute precision", () => {
    expect(computeWorkedHours({ timeIn: "08:15", timeOut: "16:45" })).toBe(8.5);
  });

  it("subtracts an unpaid break when break deduction applies", () => {
    expect(
      computeWorkedHours({
        timeIn: "07:00",
        timeOut: "16:00",
        breakMinutes: 30,
      }),
    ).toBe(8.5);
  });

  it("ignores a break of zero", () => {
    expect(
      computeWorkedHours({ timeIn: "09:00", timeOut: "17:00", breakMinutes: 0 }),
    ).toBe(8);
  });

  it("rejects a time out that is not after time in", () => {
    expect(() =>
      computeWorkedHours({ timeIn: "16:00", timeOut: "07:00" }),
    ).toThrow(/after/i);
  });

  it("rejects equal time in and time out", () => {
    expect(() =>
      computeWorkedHours({ timeIn: "08:00", timeOut: "08:00" }),
    ).toThrow(/after/i);
  });

  it("rejects a break that is not shorter than the worked span", () => {
    expect(() =>
      computeWorkedHours({
        timeIn: "08:00",
        timeOut: "09:00",
        breakMinutes: 60,
      }),
    ).toThrow(/break/i);
  });

  it("rejects a malformed time", () => {
    expect(() =>
      computeWorkedHours({ timeIn: "7am", timeOut: "16:00" }),
    ).toThrow(/time/i);
  });
});
