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
