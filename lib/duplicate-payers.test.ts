import { describe, expect, it } from "vitest";
import { duplicateFlag, phoneKey, type PayerRecord } from "./duplicate-payers";

const rec = (o: Partial<PayerRecord> & { id: string }): PayerRecord => ({
  payer_email: "ali@example.com",
  payer_phone: "0123456789",
  status: "failed",
  created_at: "2026-12-21T06:56:00Z",
  amount_sen: 4000,
  ...o,
});

describe("phoneKey", () => {
  it("treats the usual ways of writing a number as one number", () => {
    const k = phoneKey("012-345 6789");
    expect(k).toBe("123456789");
    expect(phoneKey("0123456789")).toBe(k);
    expect(phoneKey("+60 12 345 6789")).toBe(k);
    expect(phoneKey("60123456789")).toBe(k);
  });
  it("ignores anything too short or empty", () => {
    expect(phoneKey("123")).toBeNull();
    expect(phoneKey("")).toBeNull();
    expect(phoneKey(null)).toBeNull();
  });
});

describe("duplicateFlag", () => {
  const failed = rec({ id: "a", status: "failed" });
  const paid = rec({ id: "b", status: "paid", created_at: "2026-12-21T06:59:00Z" });

  it("flags a failed attempt followed by a paid one, on both rows", () => {
    expect(duplicateFlag(paid, [failed, paid])?.level).toBe("retry");
    expect(duplicateFlag(failed, [failed, paid])?.level).toBe("retry");
  });
  it("lists the attempts oldest first", () => {
    const f = duplicateFlag(paid, [paid, failed])!;
    expect(f.attempts.map((a) => a.id)).toEqual(["a", "b"]);
    expect(f.summary).toMatch(/^2 rekod pembayar ini: Gagal .*, Berjaya /);
  });
  it("matches on e-mail alone, ignoring case and spaces", () => {
    const other = rec({ id: "c", payer_email: " ALI@Example.com ", payer_phone: null });
    expect(duplicateFlag(paid, [paid, other])).not.toBeNull();
  });
  it("matches on phone alone when the e-mail differs", () => {
    const other = rec({ id: "d", payer_email: "other@example.com", payer_phone: "+60123456789" });
    expect(duplicateFlag(paid, [paid, other])).not.toBeNull();
  });
  it("warns more strongly when two records both paid", () => {
    const second = rec({ id: "e", status: "paid", created_at: "2026-12-21T07:30:00Z" });
    expect(duplicateFlag(paid, [paid, second])?.level).toBe("double");
    // The failed row of a double payment is still just a retry.
    expect(duplicateFlag(failed, [failed, paid, second])?.level).toBe("retry");
  });
  it("does not flag a different payer or one far apart in time", () => {
    const stranger = rec({ id: "f", payer_email: "x@y.com", payer_phone: "0198765432" });
    const lastYear = rec({ id: "g", created_at: "2025-12-21T06:59:00Z" });
    expect(duplicateFlag(paid, [paid, stranger, lastYear])).toBeNull();
  });
  it("never counts a record against itself", () => {
    expect(duplicateFlag(paid, [paid])).toBeNull();
  });
});
