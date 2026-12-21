import { describe, expect, it } from "vitest";
import { sourceFromReferrer, trafficSource, type SourceInput } from "./traffic-source";
import { parseReferrer } from "./utm";

const base: SourceInput = {
  utm_source: null,
  gclid: null,
  gbraid: null,
  wbraid: null,
  fbclid: null,
  fbc: null,
  referrer: null,
  payment_method: "chip",
};

describe("trafficSource", () => {
  it("prefers an explicit utm_source", () => {
    expect(trafficService({ utm_source: "newsletter", gclid: "x" })).toBe("newsletter");
  });
  it("recognises Google Ads and Meta by click id", () => {
    expect(trafficService({ gclid: "abc" })).toBe("Google Ads");
    expect(trafficService({ fbclid: "abc" })).toBe("Meta (Facebook/Instagram)");
    expect(trafficService({ fbc: "fb.1.1.abc" })).toBe("Meta (Facebook/Instagram)");
  });
  it("reads the referrer", () => {
    expect(trafficService({ referrer: "https://www.google.com.my/" })).toBe("Google (organik)");
    expect(trafficService({ referrer: "https://l.facebook.com/l.php" })).toBe("Facebook");
    expect(trafficService({ referrer: "https://example.org/blog" })).toBe("Rujukan: example.org");
  });
  it("tells an untraceable manual payment from a real direct visit", () => {
    expect(trafficService({ payment_method: "manual" })).toBe("Manual / API (tiada jejak)");
    expect(trafficService({})).toBe("Direct");
  });
});

function trafficService(over: Partial<SourceInput>) {
  return trafficSource({ ...base, ...over });
}

describe("sourceFromReferrer", () => {
  it("is null for nothing or junk", () => {
    expect(sourceFromReferrer(null)).toBeNull();
    expect(sourceFromReferrer("not a url")).toBeNull();
  });
});

describe("parseReferrer", () => {
  const own = "www.bayarfidyahonline.com";
  it("keeps an external page as origin + path, without the query", () => {
    expect(parseReferrer("https://www.google.com/search?q=fidyah+arwah", own)).toBe(
      "https://www.google.com/search"
    );
  });
  it("ignores our own pages, including without www", () => {
    expect(parseReferrer("https://www.bayarfidyahonline.com/blog/x", own)).toBe("");
    expect(parseReferrer("https://bayarfidyahonline.com/", own)).toBe("");
  });
  it("ignores the payment gateway the payer returns from", () => {
    expect(parseReferrer("https://gate.chip-in.asia/p/abc/", own)).toBe("");
  });
  it("ignores empty and non-web referrers", () => {
    expect(parseReferrer("", own)).toBe("");
    expect(parseReferrer("android-app://com.google.android.gm", own)).toBe("");
  });
});

describe("trafficSource with both click ids", () => {
  it("picks the more recent click", () => {
    const both = { gclid: "g", fbclid: "f" };
    expect(
      trafficService({ ...both, gclid_at: "2026-12-01T00:00:00Z", fbclid_at: "2026-12-10T00:00:00Z" })
    ).toBe("Meta (Facebook/Instagram)");
    expect(
      trafficService({ ...both, gclid_at: "2026-12-10T00:00:00Z", fbclid_at: "2026-12-01T00:00:00Z" })
    ).toBe("Google Ads");
  });
  it("keeps Google Ads first when there are no times (older rows)", () => {
    expect(trafficService({ gclid: "g", fbclid: "f" })).toBe("Google Ads");
  });
});
