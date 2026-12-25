import type { Donation } from "@/lib/database.types";
import { getCategory } from "@/lib/fidyah";
import { formatDateOnly } from "@/lib/utils";

/**
 * The two WhatsApp messages the site sends to a payer, as official-API
 * templates. An official number may only start a conversation with a template
 * Meta has approved, so the wording lives in the template (created in
 * Murpati/Meta) and the site only fills in the blanks, in order.
 *
 * Both templates carry a website button whose address ends in `{{1}}`; the
 * donation reference is that suffix.
 */

export interface TemplateRef {
  name: string;
  language: string;
}

export interface TemplateMessage {
  template: TemplateRef;
  /** Values for {{1}}, {{2}}… in the body, in order. */
  body: string[];
  /** The end of the button's web address (the donation reference). */
  buttonSuffix: string;
}

/**
 * Body: {{1}} name, {{2}} reference, {{3}} category, {{4}} amount (RM, no
 * prefix), {{5}} date. Button: /resit/{{1}}.
 */
export const RECEIPT_TEMPLATE: TemplateRef = {
  name: "resit_pembayaran_fidyah",
  language: "ms",
};

/**
 * Body: {{1}} name, {{2}} reference, {{3}} amount (RM, no prefix).
 * Button: /bayar/{{1}}.
 */
export const REMINDER_TEMPLATE: TemplateRef = {
  name: "peringatan_bayaran_fidyah",
  language: "ms",
};

/**
 * A value safe to put in a template blank. Meta rejects the whole message if a
 * parameter holds a line break, a tab or a run of four spaces, or is empty, so
 * a payer's odd name must never stop their receipt going out.
 */
export function cleanParam(value: string | null | undefined, max = 60): string {
  const text = (value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return text || "-";
}

type DonationFields = Pick<
  Donation,
  | "payer_name"
  | "reference"
  | "category"
  | "amount_sen"
  | "paid_at"
  | "created_at"
>;

const ringgit = (sen: number) => (sen / 100).toFixed(2);

export function receiptMessage(d: DonationFields): TemplateMessage {
  return {
    template: RECEIPT_TEMPLATE,
    body: [
      cleanParam(d.payer_name),
      cleanParam(d.reference),
      cleanParam(getCategory(d.category)?.title ?? d.category),
      ringgit(d.amount_sen),
      formatDateOnly(d.paid_at ?? d.created_at),
    ],
    buttonSuffix: d.reference,
  };
}

export function reminderMessage(d: DonationFields): TemplateMessage {
  return {
    template: REMINDER_TEMPLATE,
    body: [cleanParam(d.payer_name), cleanParam(d.reference), ringgit(d.amount_sen)],
    buttonSuffix: d.reference,
  };
}
