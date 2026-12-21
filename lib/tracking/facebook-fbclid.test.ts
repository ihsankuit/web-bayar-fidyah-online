import { describe, expect, it } from "vitest";
import { fbclidFromFbc } from "./facebook";

describe("fbclidFromFbc", () => {
  it("reads the fbclid out of an _fbc cookie", () => {
    expect(fbclidFromFbc("fb.1.1733000000000.IwAR0abc-DEF_123")).toBe(
      "IwAR0abc-DEF_123"
    );
  });
  it("keeps dots that belong to the fbclid", () => {
    expect(fbclidFromFbc("fb.2.1733000000000.Iw.AR.0")).toBe("Iw.AR.0");
  });
  it("is empty when there is nothing usable", () => {
    expect(fbclidFromFbc(null)).toBe("");
    expect(fbclidFromFbc("")).toBe("");
    expect(fbclidFromFbc("fb.1.123")).toBe("");
    expect(fbclidFromFbc("xx.1.123.abc")).toBe("");
  });
});
