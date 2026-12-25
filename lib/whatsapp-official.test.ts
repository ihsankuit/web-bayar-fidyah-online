import { describe, expect, it } from "vitest";
import { buildTemplatePayload } from "./whatsapp-official";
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
  it("fills the receipt template in order", () => {
    const m = receiptMessage(donation);
    expect(m.template).toEqual(RECEIPT_TEMPLATE);
    expect(m.body).toHaveLength(5);
    expect(m.body[0]).toBe("Ahmad bin Ali");
    expect(m.body[1]).toBe("FID-ABC123XYZ9");
    expect(m.body[3]).toBe("120.00");
    expect(m.buttonSuffix).toBe("FID-ABC123XYZ9");
  });
  it("fills the reminder template in order", () => {
    const m = reminderMessage(donation);
    expect(m.template).toEqual(REMINDER_TEMPLATE);
    expect(m.body).toEqual(["Ahmad bin Ali", "FID-ABC123XYZ9", "120.00"]);
  });
});

describe("buildTemplatePayload", () => {
  it("builds the Cloud API body with a body and a url button", () => {
    const p = buildTemplatePayload("60123456789", reminderMessage(donation));
    expect(p).toMatchObject({
      messaging_product: "whatsapp",
      to: "60123456789",
      type: "template",
      template: { name: "peringatan_bayaran_fidyah", language: { code: "ms" } },
    });
    const parts = p.template.components as { type: string; sub_type?: string; index?: string; parameters: { text: string }[] }[];
    expect(parts[0].type).toBe("body");
    expect(parts[0].parameters.map((x) => x.text)).toEqual(["Ahmad bin Ali", "FID-ABC123XYZ9", "120.00"]);
    expect(parts[1]).toMatchObject({ type: "button", sub_type: "url", index: "0" });
    expect(parts[1].parameters[0].text).toBe("FID-ABC123XYZ9");
  });
});
