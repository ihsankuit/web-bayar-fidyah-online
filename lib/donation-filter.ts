import type { Donation, DonationStatus } from "@/lib/database.types";
import { needsReview } from "@/lib/payment-methods";
import { sourceGroup, type SourceGroup } from "@/lib/traffic-source";

/**
 * The filter behind the Admin donations list, as plain data so the page and
 * the bulk actions apply exactly the same rules: a bulk action on "everything
 * filtered" must touch the same records the list shows.
 */

/** Escape characters that are meaningful in PostgREST's `or=` filter syntax. */
export function searchTerm(term: string): string {
  return term.replace(/[%,()]/g, "");
}

/** The `or=` clauses for a search box value, or none when it is empty. */
export function searchConditions(term: string): string[] {
  return term
    ? [
        `payer_name.ilike.%${term}%`,
        `payer_email.ilike.%${term}%`,
        `reference.ilike.%${term}%`,
      ]
    : [];
}

export interface DonationFilter {
  /** Restrict to this status, or null for any. */
  status: DonationStatus | null;
  /** A PostgREST `or=` expression, or null for none. */
  or: string | null;
}

/**
 * @param status "all", a status, or "review" (waiting for staff to check a
 *   transfer against a bank statement).
 * @param term the search box value, already passed through searchTerm().
 */
export function donationFilter(status: string, term: string): DonationFilter {
  const search = searchConditions(term);

  if (status === "review") {
    // A payment recorded over the API as already paid (QR / bank transfer), or
    // a payer's own manual transfer once they have uploaded proof.
    const review = [
      "payment_method.in.(qr,bank_transfer)",
      "and(payment_method.eq.manual,proof_of_payment_path.not.is.null)",
    ];
    // Two separate .or() calls would not be a reliable AND, so a search over
    // the review list is spelled out as one OR of (review AND match) pairs.
    const combined = search.length
      ? review.flatMap((r) => search.map((m) => `and(${r},${m})`))
      : review;
    return { status: "pending", or: combined.join(",") };
  }

  return {
    status: status !== "all" ? (status as DonationStatus) : null,
    or: search.length ? search.join(",") : null,
  };
}

/**
 * The same filter, applied to rows already in memory, for the one part SQL
 * cannot do: the traffic source is worked out from several columns (UTM, click
 * ids, referrer, payment method), so it is computed by the same function that
 * labels each row rather than by a second copy of the rules in a query.
 */
export function matchesFilter(
  d: Donation,
  status: string,
  source: SourceGroup | null
): boolean {
  if (status === "review") {
    if (!needsReview(d)) return false;
  } else if (status !== "all" && d.status !== status) {
    return false;
  }
  return source === null || sourceGroup(d) === source;
}
