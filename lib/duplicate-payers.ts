import { formatDate } from "@/lib/utils";

/**
 * Spots a payer who has more than one record close together: the usual cause
 * is a first attempt that failed and a second that went through, and once in a
 * while two attempts both paid. The same person is recognised by e-mail or by
 * phone number, whichever matches.
 */

export interface PayerRecord {
  id: string;
  payer_email: string;
  payer_phone: string | null;
  status: "pending" | "paid" | "failed";
  created_at: string;
  amount_sen: number;
}

/** How far apart two records can be and still count as the same attempt. */
export const RELATED_WINDOW_DAYS = 7;
const DAY_MS = 86_400_000;

export function emailKey(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Digits of a phone number with the country code and trunk zero removed, so
 * "012-345 6789", "0123456789" and "+60 12 345 6789" are one number. Anything
 * with fewer than 8 digits is not treated as a number at all.
 */
export function phoneKey(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  const national = digits.startsWith("60")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  return national.length >= 8 ? national : null;
}

export type DuplicateLevel =
  /** Another attempt exists, e.g. a failed one before this paid one. */
  | "retry"
  /** Two records both paid: the payer may have paid twice. */
  | "double";

export interface DuplicateFlag {
  level: DuplicateLevel;
  /** Every record of this payer in the window, oldest first, this one included. */
  attempts: PayerRecord[];
  /** One line saying what happened, in order. */
  summary: string;
}

const STATUS_LABEL: Record<PayerRecord["status"], string> = {
  paid: "Berjaya",
  failed: "Gagal",
  pending: "Menunggu",
};

export function duplicateFlag(
  donation: PayerRecord,
  pool: PayerRecord[]
): DuplicateFlag | null {
  const email = emailKey(donation.payer_email);
  const phone = phoneKey(donation.payer_phone);
  const at = Date.parse(donation.created_at);

  const others = pool.filter((o) => {
    if (o.id === donation.id) return false;
    if (Math.abs(Date.parse(o.created_at) - at) > RELATED_WINDOW_DAYS * DAY_MS) {
      return false;
    }
    return (
      emailKey(o.payer_email) === email ||
      (phone !== null && phoneKey(o.payer_phone) === phone)
    );
  });
  if (others.length === 0) return null;

  const attempts = [donation, ...others].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
  const paid = attempts.filter((a) => a.status === "paid").length;
  const level: DuplicateLevel =
    donation.status === "paid" && paid > 1 ? "double" : "retry";

  const summary =
    `${attempts.length} rekod pembayar ini: ` +
    attempts
      .map((a) => `${STATUS_LABEL[a.status]} ${formatDate(a.created_at)}`)
      .join(", ");
  return { level, attempts, summary };
}
