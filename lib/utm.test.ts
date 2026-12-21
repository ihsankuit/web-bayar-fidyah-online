import { describe, expect, it } from "vitest";
import { CLICK_ID_TTL_DAYS, isClickFresh } from "./utm";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 21);

describe("isClickFresh", () => {
  it("accepts a recent click and one on the last day", () => {
    expect(isClickFresh(NOW - 3 * DAY, NOW)).toBe(true);
    expect(isClickFresh(NOW - CLICK_ID_TTL_DAYS * DAY, NOW)).toBe(true);
  });
  it("rejects a click past the window", () => {
    expect(isClickFresh(NOW - (CLICK_ID_TTL_DAYS + 1) * DAY, NOW)).toBe(false);
  });
  it("rejects an unknown time", () => {
    expect(isClickFresh(0, NOW)).toBe(false);
  });
});
