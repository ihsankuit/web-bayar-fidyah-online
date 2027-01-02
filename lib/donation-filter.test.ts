import { describe, expect, it } from "vitest";
import { donationFilter, searchTerm } from "./donation-filter";

describe("searchTerm", () => {
  it("strips what would break the or= syntax", () => {
    expect(searchTerm("ali,(bin)%")).toBe("alibin");
  });
});

describe("donationFilter", () => {
  it("is empty for all with no search", () => {
    expect(donationFilter("all", "")).toEqual({ status: null, or: null });
  });
  it("filters by status", () => {
    expect(donationFilter("failed", "").status).toBe("failed");
  });
  it("searches name, e-mail and reference", () => {
    const f = donationFilter("all", "ali");
    expect(f.or).toBe(
      "payer_name.ilike.%ali%,payer_email.ilike.%ali%,reference.ilike.%ali%"
    );
  });
  it("review means pending plus the manual-transfer cases", () => {
    const f = donationFilter("review", "");
    expect(f.status).toBe("pending");
    expect(f.or).toContain("payment_method.in.(qr,bank_transfer)");
  });
  it("a search inside review pairs every review case with every match", () => {
    const f = donationFilter("review", "ali");
    expect(f.or).toContain(
      "and(payment_method.in.(qr,bank_transfer),payer_name.ilike.%ali%)"
    );
    expect(f.or).toContain(
      "and(and(payment_method.eq.manual,proof_of_payment_path.not.is.null),reference.ilike.%ali%)"
    );
  });
});

import { matchesFilter } from "./donation-filter";
import type { Donation } from "./database.types";

const row = (o: Partial<Donation>): Donation =>
  ({
    status: "paid",
    payment_method: "chip",
    proof_of_payment_path: null,
    utm_source: null,
    utm_medium: null,
    gclid: null,
    gbraid: null,
    wbraid: null,
    fbclid: null,
    fbc: null,
    referrer: null,
    ...o,
  }) as Donation;

describe("matchesFilter", () => {
  it("combines status and source", () => {
    const ads = row({ gclid: "x" });
    expect(matchesFilter(ads, "paid", "google_ads")).toBe(true);
    expect(matchesFilter(ads, "failed", "google_ads")).toBe(false);
    expect(matchesFilter(ads, "paid", "meta")).toBe(false);
    expect(matchesFilter(ads, "all", null)).toBe(true);
  });
  it("review means waiting on a bank statement check", () => {
    const pending = row({ status: "pending", payment_method: "qr" });
    expect(matchesFilter(pending, "review", null)).toBe(true);
    expect(matchesFilter(row({ status: "pending" }), "review", null)).toBe(false);
  });
});
