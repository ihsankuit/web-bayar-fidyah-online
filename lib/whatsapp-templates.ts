import type { Donation } from "@/lib/database.types";
import { getCategory } from "@/lib/fidyah";
import { SITE_URL } from "@/lib/site-url";
import { formatDateOnly } from "@/lib/utils";

/**
 * The two WhatsApp messages the site sends to a payer, as official-API
 * templates. An official number may only start a conversation with a template
 * Meta has approved, so the wording lives in the template (created in
 * Murpati) and the site only fills in the blanks, in order.
 *
 * The link is a blank in the body, not a button: Murpati's send-template
 * endpoint takes body values and a media header, and has no field for a
 * button's address.
 */

export interface TemplateRef {
  name: string;
  language: string;
}

export interface TemplateMessage {
  template: TemplateRef;
  /** Values for {{1}}, {{2}}… in the body, in order. */
  body: string[];
  /**
   * Names this exact message. Sending the same key twice sends once, so a
   * retry after a dropped connection cannot message (and bill) a payer twice.
   */
  idempotencyKey: string;
}

/**
 * Body: {{1}} name, {{2}} reference, {{3}} category, {{4}} amount (RM, no
 * prefix), {{5}} date, {{6}} receipt link.
 */
export const RECEIPT_TEMPLATE: TemplateRef = {
  name: "resit_fidyah_pautan",
  language: "ms",
};

/**
 * Body: {{1}} name, {{2}} reference, {{3}} amount (RM, no prefix),
 * {{4}} payment link.
 */
export const REMINDER_TEMPLATE: TemplateRef = {
  name: "peringatan_fidyah_pautan",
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

/** Letters, digits, dot, dash, underscore and colon only, as Murpati requires. */
function keyPart(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "-");
}

export function receiptMessage(d: DonationFields): TemplateMessage {
  return {
    template: RECEIPT_TEMPLATE,
    body: [
      cleanParam(d.payer_name),
      cleanParam(d.reference),
      cleanParam(getCategory(d.category)?.title ?? d.category),
      ringgit(d.amount_sen),
      formatDateOnly(d.paid_at ?? d.created_at),
      `${SITE_URL}/resit/${encodeURIComponent(d.reference)}`,
    ],
    idempotencyKey: `resit-${keyPart(d.reference)}`,
  };
}

/**
 * @param attempt Which reminder this is for the payer (1, 2, 3…). Each one
 *   gets its own key, so a second reminder is sent while a retry of the same
 *   one is not repeated.
 */
export function reminderMessage(d: DonationFields, attempt: number): TemplateMessage {
  return {
    template: REMINDER_TEMPLATE,
    body: [
      cleanParam(d.payer_name),
      cleanParam(d.reference),
      ringgit(d.amount_sen),
      `${SITE_URL}/bayar/${encodeURIComponent(d.reference)}`,
    ],
    idempotencyKey: `peringatan-${keyPart(d.reference)}-${attempt}`,
  };
}
