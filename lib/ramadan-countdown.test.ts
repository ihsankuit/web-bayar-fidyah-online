import { describe, expect, it } from "vitest";
import { malaysiaTodayKey, ramadanStatus } from "./ramadan-countdown";

const STARTS = ["2026-02-18", "2027-02-08"];

describe("ramadanStatus", () => {
  it("counts the days to the next Ramadan", () => {
    expect(ramadanStatus("2026-12-14", STARTS)).toEqual({
      kind: "before",
      daysLeft: 56,
      startKey: "2027-02-08",
    });
  });

  it("says 1 day the day before", () => {
    const s = ramadanStatus("2027-02-07", STARTS);
    expect(s).toMatchObject({ kind: "before", daysLeft: 1 });
  });

  it("flips to Ramadan on the first day and counts the day number", () => {
    expect(ramadanStatus("2027-02-08", STARTS)).toEqual({ kind: "during", day: 1 });
    expect(ramadanStatus("2027-03-09", STARTS)).toEqual({ kind: "during", day: 30 });
  });

  it("hides when Ramadan is far off or over", () => {
    expect(ramadanStatus("2027-03-10", STARTS)).toBeNull();
    expect(ramadanStatus("2026-06-01", ["2027-02-08"])).toBeNull();
  });

  it("only shows inside the window", () => {
    expect(ramadanStatus("2026-10-11", STARTS)?.kind).toBe("before"); // 120 days
    expect(ramadanStatus("2026-10-10", STARTS)).toBeNull(); // 121 days
  });
});

describe("malaysiaTodayKey", () => {
  it("uses the Malaysia date, not UTC", () => {
    // 20:00 UTC on 13 Dec is already 14 Dec in Malaysia.
    expect(malaysiaTodayKey(new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-14");
    expect(malaysiaTodayKey(new Date("2026-12-13T15:59:00Z"))).toBe("2026-12-13");
  });
});

import { splitCountdown, startOfDayMs } from "./ramadan-countdown";

describe("startOfDayMs", () => {
  it("is midnight Malaysia time, eight hours before midnight UTC", () => {
    expect(startOfDayMs("2027-02-08")).toBe(Date.UTC(2027, 1, 7, 16, 0, 0));
  });
});

describe("splitCountdown", () => {
  it("splits into days, hours, minutes and seconds", () => {
    const ms = ((38 * 24 + 7) * 3600 + 56 * 60 + 39) * 1000;
    expect(splitCountdown(ms)).toEqual({ days: 38, hours: 7, minutes: 56, seconds: 39 });
  });
  it("never goes negative", () => {
    expect(splitCountdown(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
  it("counts to Ramadan from a given moment", () => {
    // 31 Dec 2026 15:03:21 MYT is 39 days minus that much before 8 Feb 00:00.
    const now = Date.UTC(2026, 11, 31, 7, 3, 21);
    const p = splitCountdown(startOfDayMs("2027-02-08") - now);
    expect(p).toEqual({ days: 38, hours: 8, minutes: 56, seconds: 39 });
  });
});
