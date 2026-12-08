import { describe, expect, it } from "vitest";
import {
  KAFFARAH_KINDS,
  KAFFARAH_RATE_SEN,
  MAX_KAFFARAH_UNITS,
  getKaffarahKind,
  isKaffarahCategory,
  kaffarahOrder,
} from "./kaffarah";
import { payerNote } from "./donation-note";

const RATE = 400;
const both = { eligibility: true, wakalah: true };

describe("kaffarahOrder", () => {
  it("prices one kaffarah as people x rate", () => {
    const jimak = kaffarahOrder("kaffarah_jimak", 1, both);
    const nazar = kaffarahOrder("kaffarah_nazar", 1, { wakalah: true });
    if (!jimak.ok || !nazar.ok) throw new Error("expected ok");
    expect(jimak.totalSen).toBe(60 * RATE); // RM240
    expect(nazar.totalSen).toBe(10 * RATE); // RM40
    expect(jimak.persons).toBe(60);
  });

  it("multiplies by the number of kaffarah settled", () => {
    const r = kaffarahOrder("kaffarah_zihar", 3, both);
    if (!r.ok) throw new Error(r.error);
    expect(r.persons).toBe(180);
    expect(r.totalSen).toBe(180 * RATE);
  });

  it("is fixed at RM4 a person, whatever the fidyah rate", () => {
    expect(KAFFARAH_RATE_SEN).toBe(400);
    const r = kaffarahOrder("kaffarah_sumpah", 1, { wakalah: true });
    if (!r.ok) throw new Error(r.error);
    expect(r.totalSen).toBe(4000); // RM40
    expect(r.persons).toBe(10);
  });

  it("treats sumpah like nazar: no inability declaration", () => {
    expect(getKaffarahKind("kaffarah_sumpah")?.needsEligibility).toBe(false);
    expect(kaffarahOrder("kaffarah_sumpah", 1, undefined).ok).toBe(false);
  });

  it("refuses jimak and zihar without the inability declaration", () => {
    for (const id of ["kaffarah_jimak", "kaffarah_zihar"]) {
      expect(kaffarahOrder(id, 1, { wakalah: true }).ok).toBe(false);
    }
  });

  it("does not ask nazar for the inability declaration", () => {
    expect(kaffarahOrder("kaffarah_nazar", 1, { wakalah: true }).ok).toBe(true);
  });

  it("always needs the appointment of the organisation", () => {
    expect(kaffarahOrder("kaffarah_nazar", 1, { eligibility: true }).ok).toBe(false);
    expect(kaffarahOrder("kaffarah_nazar", 1, undefined).ok).toBe(false);
  });

  it("rejects a missing, zero, fractional or too large count", () => {
    for (const units of [undefined, 0, -1, 1.5, MAX_KAFFARAH_UNITS + 1]) {
      expect(kaffarahOrder("kaffarah_nazar", units, both).ok).toBe(false);
    }
    expect(kaffarahOrder("kaffarah_nazar", MAX_KAFFARAH_UNITS, both).ok).toBe(true);
  });

  it("rejects an unknown kind", () => {
    expect(kaffarahOrder("uzur_tua", 1, both).ok).toBe(false);
  });

  it("records the declarations as system lines", () => {
    const r = kaffarahOrder("kaffarah_jimak", 2, both);
    if (!r.ok) throw new Error(r.error);
    expect(r.notes[0]).toBe("Kaffarah: 2 x 60 orang miskin = 120 orang.");
    expect(r.notes.filter((n) => n.startsWith("Pengakuan kaffarah:"))).toHaveLength(2);
  });
});

describe("kaffarah kinds", () => {
  it("are recognised by id", () => {
    expect(KAFFARAH_KINDS).toHaveLength(4);
    expect(isKaffarahCategory("kaffarah_zihar")).toBe(true);
    expect(isKaffarahCategory("lewat_qada")).toBe(false);
    expect(getKaffarahKind("kaffarah_nazar")?.persons).toBe(10);
  });
});

describe("payerNote", () => {
  it("keeps what the payer wrote and drops the system lines", () => {
    const message = [
      "Kaffarah: 1 x 60 orang miskin = 60 orang.",
      "Pengakuan kaffarah: tidak mampu memerdekakan hamba atau berpuasa dua bulan berturut-turut.",
      "Pengakuan kaffarah: mewakilkan pertubuhan membeli dan mengagihkan makanan kepada orang miskin bagi pihak pembayar.",
      "Semoga diterima Allah.",
    ].join("\n");
    expect(payerNote(message)).toBe("Semoga diterima Allah.");
  });

  it("still drops the lewat qada' working, and handles no note at all", () => {
    expect(payerNote("Lewat qada': 2025 (1446H) 5 hari x1. Hari dikenakan: 5.\nDoa saya")).toBe("Doa saya");
    expect(payerNote(null)).toBe("");
    expect(payerNote(undefined)).toBe("");
  });
});
