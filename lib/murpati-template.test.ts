import { describe, expect, it } from "vitest";
import { buildSendTemplateBody, isOfficialSession } from "./murpati";
import {
  cleanParam,
  receiptMessage,
  reminderMessage,
  RECEIPT_TEMPLATE,
  REMINDER_TEMPLATE,
} from "./whatsapp-templates";

const donation = {
  payer_name: "Ahmad  bin\nAli",
  reference: "FID-ABC123XYZ9",
  category: "warga_emas",
  amount_sen: 12000,
  paid_at: "2026-12-25T04:00:00Z",
  created_at: "2026-12-25T03:00:00Z",
};

describe("cleanParam", () => {
  it("removes what Meta rejects", () => {
    expect(cleanParam("Ahmad  bin\nAli\t")).toBe("Ahmad bin Ali");
  });
  it("never returns an empty value", () => {
    expect(cleanParam("")).toBe("-");
    expect(cleanParam(null)).toBe("-");
    expect(cleanParam("   \n ")).toBe("-");
  });
  it("caps length", () => {
    expect(cleanParam("x".repeat(100)).length).toBe(60);
  });
});

describe("messages", () => {
  it("fills the receipt template in order, ending with the receipt link", () => {
    const m = receiptMessage(donation);
    expect(m.template).toEqual(RECEIPT_TEMPLATE);
    expect(m.body).toHaveLength(6);
    expect(m.body[0]).toBe("Ahmad bin Ali");
    expect(m.body[3]).toBe("120.00");
    expect(m.body[5]).toMatch(/\/resit\/FID-ABC123XYZ9$/);
  });
  it("fills the reminder template in order, ending with the payment link", () => {
    const m = reminderMessage(donation, 1);
    expect(m.template).toEqual(REMINDER_TEMPLATE);
    expect(m.body).toHaveLength(4);
    expect(m.body.slice(0, 3)).toEqual(["Ahmad bin Ali", "FID-ABC123XYZ9", "120.00"]);
    expect(m.body[3]).toMatch(/\/bayar\/FID-ABC123XYZ9$/);
  });
});

describe("reminder steps", () => {
  const name = (attempt: number, stage?: number) =>
    reminderMessage(donation, attempt, stage).template.name;
  it("words each follow-up differently, staying on the last", () => {
    expect([1, 2, 3, 4].map((n) => name(n))).toEqual([
      "peringatan_fidyah_pautan",
      "peringatan_fidyah_susulan2",
      "peringatan_fidyah_susulan3",
      "peringatan_fidyah_susulan3",
    ]);
  });
  it("follows the step the admin chose", () => {
    expect(name(1, 2)).toBe("peringatan_fidyah_susulan2");
  });
});

describe("idempotency keys", () => {
  const valid = /^[A-Za-z0-9._:-]{8,128}$/;
  it("meet Murpati's format", () => {
    expect(receiptMessage(donation).idempotencyKey).toMatch(valid);
    expect(reminderMessage(donation, 1).idempotencyKey).toMatch(valid);
  });
  it("are stable for a retry and differ for the next reminder", () => {
    expect(receiptMessage(donation).idempotencyKey).toBe(receiptMessage(donation).idempotencyKey);
    expect(reminderMessage(donation, 1).idempotencyKey).toBe(reminderMessage(donation, 1).idempotencyKey);
    expect(reminderMessage(donation, 1).idempotencyKey).not.toBe(reminderMessage(donation, 2).idempotencyKey);
  });
  it("replace characters Murpati refuses", () => {
    const m = receiptMessage({ ...donation, reference: "FID 12/34 ABCD" });
    expect(m.idempotencyKey).toMatch(valid);
  });
});

describe("send-template request", () => {
  it("builds the body Murpati documents", () => {
    const body = buildSendTemplateBody("official:601113190312", "60123456789", reminderMessage(donation, 1));
    expect(body).toEqual({
      session_id: "official:601113190312",
      pipeline: "official",
      to: "60123456789",
      template_name: "peringatan_fidyah_pautan",
      language: "ms",
      body_params: expect.any(Array),
    });
    expect(body.body_params).toHaveLength(4);
  });
});

describe("isOfficialSession", () => {
  it("is true only for official: session ids", () => {
    expect(isOfficialSession({ apiKey: "k", sessionId: "official:601113190312" })).toBe(true);
    expect(isOfficialSession({ apiKey: "k", sessionId: "sess_abc" })).toBe(false);
    expect(isOfficialSession({ apiKey: "k", sessionId: "" })).toBe(false);
  });
});

import { agihanMessage, readAgihanParams } from "./whatsapp-templates";

describe("agihan template", () => {
  const params = {
    date: "20 Disember 2026",
    location: "Kampung Baru",
    amount: "5000.00",
    beneficiaries: "50 keluarga asnaf",
  };
  const who = { name: "Siti", phone: "60123456789", amountSen: 4000, paidOn: "15 Disember 2026" };

  it("fills the seven blanks in order", () => {
    const m = agihanMessage(who, params, "d1");
    expect(m.template.name).toBe("makluman_agihan_fidyah");
    expect(m.body).toEqual([
      "Siti",
      "40.00",
      "15 Disember 2026",
      "20 Disember 2026",
      "Kampung Baru",
      "5000.00",
      "50 keluarga asnaf",
    ]);
  });
  it("keys one message per distribution and recipient", () => {
    const valid = /^[A-Za-z0-9._:-]{8,128}$/;
    const a = agihanMessage(who, params, "d1").idempotencyKey;
    expect(a).toMatch(valid);
    expect(a).toBe(agihanMessage(who, params, "d1").idempotencyKey);
    expect(a).not.toBe(agihanMessage(who, params, "d2").idempotencyKey);
    expect(a).not.toBe(agihanMessage({ ...who, phone: "60129999999" }, params, "d1").idempotencyKey);
  });
});

describe("readAgihanParams", () => {
  const form = (o: Record<string, string>) => (n: string) => o[n] ?? "";
  it("needs all four values", () => {
    const r = readAgihanParams(form({ agihan_date: "x", agihan_location: "y" }));
    expect(r.ok).toBe(false);
  });
  it("formats the amount and rejects nonsense", () => {
    const ok = readAgihanParams(
      form({ agihan_date: "d", agihan_location: "l", agihan_beneficiaries: "b", agihan_amount: "1,250" })
    );
    expect(ok.ok && ok.params.amount).toBe("1250.00");
    const bad = readAgihanParams(
      form({ agihan_date: "d", agihan_location: "l", agihan_beneficiaries: "b", agihan_amount: "abc" })
    );
    expect(bad.ok).toBe(false);
  });
});

import { isTimeoutError } from "./murpati";

describe("isTimeoutError", () => {
  it("recognises the abort fetch throws on timeout", () => {
    const t = new Error("The operation was aborted due to timeout");
    t.name = "TimeoutError";
    expect(isTimeoutError(t)).toBe(true);
    const a = new Error("aborted");
    a.name = "AbortError";
    expect(isTimeoutError(a)).toBe(true);
  });
  it("ignores other errors", () => {
    expect(isTimeoutError(new Error("HTTP 500"))).toBe(false);
    expect(isTimeoutError("nope")).toBe(false);
  });
});
