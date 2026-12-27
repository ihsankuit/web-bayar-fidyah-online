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
 * One template per step of the follow-up sequence, all with the same four
 * blanks as REMINDER_TEMPLATE, so a payer chased twice does not read the same
 * message twice. Steps past the end stay on the last one.
 */
export const REMINDER_TEMPLATES: TemplateRef[] = [
  REMINDER_TEMPLATE,
  { name: "peringatan_fidyah_susulan2", language: "ms" },
  { name: "peringatan_fidyah_susulan3", language: "ms" },
];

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
 * @param stage Which step of the sequence to word it as (1, 2, 3…).
 */
export function reminderMessage(
  d: DonationFields,
  attempt: number,
  stage: number = attempt
): TemplateMessage {
  const index = Math.min(Math.max(stage, 1), REMINDER_TEMPLATES.length) - 1;
  return {
    template: REMINDER_TEMPLATES[index],
    body: [
      cleanParam(d.payer_name),
      cleanParam(d.reference),
      ringgit(d.amount_sen),
      `${SITE_URL}/bayar/${encodeURIComponent(d.reference)}`,
    ],
    idempotencyKey: `peringatan-${keyPart(d.reference)}-${attempt}`,
  };
}

/**
 * Body: {{1}} name, {{2}} amount paid (RM, no prefix), {{3}} payment date,
 * {{4}} distribution date, {{5}} location, {{6}} amount distributed (RM, no
 * prefix), {{7}} beneficiaries.
 */
export const AGIHAN_TEMPLATE: TemplateRef = {
  name: "makluman_agihan_fidyah",
  language: "ms",
};

/** What an admin fills in once for a whole distribution. */
export interface AgihanParams {
  /** When it was distributed, as it should read in the message. */
  date: string;
  location: string;
  /** Amount distributed in RM, e.g. "1000.00". */
  amount: string;
  beneficiaries: string;
}

export interface AgihanRecipientFields {
  name: string;
  phone: string;
  amountSen: number;
  /** Date of their latest payment, already formatted. */
  paidOn: string;
}

export function agihanMessage(
  r: AgihanRecipientFields,
  p: AgihanParams,
  distributionId: string
): TemplateMessage {
  return {
    template: AGIHAN_TEMPLATE,
    body: [
      cleanParam(r.name),
      ringgit(r.amountSen),
      cleanParam(r.paidOn),
      cleanParam(p.date),
      cleanParam(p.location, 100),
      cleanParam(p.amount),
      cleanParam(p.beneficiaries, 100),
    ],
    // One distribution, one recipient, one message: a retry of the same
    // send is recognised, a different distribution is not blocked.
    idempotencyKey: `agihan-${keyPart(distributionId)}-${keyPart(r.phone)}`,
  };
}

/** Reads and checks the four values from the agihan form. */
export function readAgihanParams(
  get: (name: string) => string
): { ok: true; params: AgihanParams } | { ok: false; error: string } {
  const date = get("agihan_date").trim();
  const location = get("agihan_location").trim();
  const beneficiaries = get("agihan_beneficiaries").trim();
  const amountRaw = get("agihan_amount").trim().replace(/,/g, "");
  if (!date || !location || !beneficiaries || !amountRaw) {
    return {
      ok: false,
      error:
        "Sila isi tarikh agihan, lokasi, jumlah agihan dan penerima manfaat.",
    };
  }
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false, error: "Jumlah agihan tidak sah." };
  }
  return {
    ok: true,
    params: { date, location, beneficiaries, amount: amount.toFixed(2) },
  };
}
