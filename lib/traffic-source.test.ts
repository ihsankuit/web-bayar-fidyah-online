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

import { parseSourceGroup, sourceGroup } from "./traffic-source";

describe("sourceGroup", () => {
  const g = (over: Partial<SourceInput & { utm_medium: string | null }>) =>
    sourceGroup({ ...base, ...over });

  it("folds utm_source values into groups", () => {
    expect(g({ utm_source: "facebook" })).toBe("meta");
    expect(g({ utm_source: "IG" })).toBe("meta");
    expect(g({ utm_source: "google", utm_medium: "cpc" })).toBe("google_ads");
    expect(g({ utm_source: "google", utm_medium: "organic" })).toBe("organik");
    expect(g({ utm_source: "chatbot-wa" })).toBe("whatsapp");
    expect(g({ utm_source: "newsletter" })).toBe("lain");
  });
  it("uses click ids when there is no utm_source", () => {
    expect(g({ gclid: "x" })).toBe("google_ads");
    expect(g({ fbclid: "x" })).toBe("meta");
    expect(
      g({ gclid: "x", fbclid: "y", gclid_at: "2026-12-01T00:00:00Z", fbclid_at: "2026-12-10T00:00:00Z" })
    ).toBe("meta");
  });
  it("uses the referrer after that", () => {
    expect(g({ referrer: "https://www.google.com/search" })).toBe("organik");
    expect(g({ referrer: "https://l.facebook.com/l.php" })).toBe("meta");
    expect(g({ referrer: "https://wa.me/x" })).toBe("whatsapp");
    expect(g({ referrer: "https://example.org/" })).toBe("lain");
  });
  it("falls back to manual or direct", () => {
    expect(g({ payment_method: "manual" })).toBe("manual");
    expect(g({})).toBe("direct");
  });
  it("agrees with the label trafficSource shows", () => {
    expect(trafficService({ gclid: "x" })).toBe("Google Ads");
    expect(g({ gclid: "x" })).toBe("google_ads");
  });
});

describe("parseSourceGroup", () => {
  it("accepts only known groups", () => {
    expect(parseSourceGroup("meta")).toBe("meta");
    expect(parseSourceGroup("nope")).toBeNull();
    expect(parseSourceGroup(undefined)).toBeNull();
  });
});
