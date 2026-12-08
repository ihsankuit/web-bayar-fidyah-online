/**
 * Kaffarah: the three kinds the site takes payment for, and how an order is
 * priced. Pure, so the form, the server and the tests all use the one rule.
 *
 * Paying kaffarah here means feeding the required number of poor people, one
 * serving each. One kaffarah is (number of poor people) x KAFFARAH_RATE_SEN,
 * and a payer can settle several at once (`units`).
 */

/**
 * Per-serving rate for kaffarah, in sen (RM4.00). Deliberately its own
 * constant, not the fidyah rate in site settings: changing the fidyah rate in
 * Admin must not silently reprice kaffarah, and a fixed figure keeps what the
 * page promises, what the server charges and what the receipt records the same.
 */
export const KAFFARAH_RATE_SEN = 400;

export type KaffarahKindId =
  | "kaffarah_jimak"
  | "kaffarah_zihar"
  | "kaffarah_nazar"
  | "kaffarah_sumpah";

export interface KaffarahKind {
  id: KaffarahKindId;
  title: string;
  /** Poor people to feed for one kaffarah. */
  persons: number;
  /**
   * Jimak and zihar must be tried in order (free a slave, fast two months,
   * then feed), so feeding is only valid for someone who cannot do the earlier
   * options. The payer has to say that is them. Nazar/sumpah lets the payer
   * choose feeding outright.
   */
  needsEligibility: boolean;
}

export const KAFFARAH_KINDS: KaffarahKind[] = [
  {
    id: "kaffarah_jimak",
    title: "Kaffarah bersetubuh pada siang Ramadan",
    persons: 60,
    needsEligibility: true,
  },
  {
    id: "kaffarah_zihar",
    title: "Kaffarah zihar",
    persons: 60,
    needsEligibility: true,
  },
  {
    id: "kaffarah_nazar",
    title: "Kaffarah nazar",
    persons: 10,
    needsEligibility: false,
  },
  {
    id: "kaffarah_sumpah",
    title: "Kaffarah sumpah",
    persons: 10,
    needsEligibility: false,
  },
];

/** The most kaffarah one payment can settle. */
export const MAX_KAFFARAH_UNITS = 10;

export function getKaffarahKind(id: string): KaffarahKind | undefined {
  return KAFFARAH_KINDS.find((k) => k.id === id);
}

export function isKaffarahCategory(id: string): boolean {
  return getKaffarahKind(id) !== undefined;
}

export interface KaffarahAck {
  /** "I cannot free a slave or fast two months running." */
  eligibility: boolean;
  /** "I appoint the organisation to buy and distribute the food for me." */
  wakalah: boolean;
}

export type KaffarahOrder =
  | {
      ok: true;
      kind: KaffarahKind;
      units: number;
      /** Poor people fed across all units. */
      persons: number;
      totalSen: number;
      /** System lines recorded at the top of the donation's note. */
      notes: string[];
    }
  | { ok: false; error: string };

/** Price a kaffarah order, or say why it cannot be placed. */
export function kaffarahOrder(
  categoryId: string,
  units: number | undefined,
  ack: Partial<KaffarahAck> | undefined
): KaffarahOrder {
  const kind = getKaffarahKind(categoryId);
  if (!kind) return { ok: false, error: "Jenis kaffarah tidak sah." };

  if (
    units === undefined ||
    !Number.isInteger(units) ||
    units < 1 ||
    units > MAX_KAFFARAH_UNITS
  ) {
    return {
      ok: false,
      error: `Bilangan kaffarah mesti antara 1 dan ${MAX_KAFFARAH_UNITS}.`,
    };
  }
  if (kind.needsEligibility && !ack?.eligibility) {
    return {
      ok: false,
      error:
        "Memberi makan hanya sah bagi yang tidak mampu memerdekakan hamba dan berpuasa dua bulan berturut-turut. Sila sahkan pengakuan itu.",
    };
  }
  if (!ack?.wakalah) {
    return {
      ok: false,
      error:
        "Sila sahkan anda mewakilkan kami membeli dan mengagihkan makanan bagi pihak anda.",
    };
  }

  const persons = kind.persons * units;
  const notes = [
    `Kaffarah: ${units} x ${kind.persons} orang miskin = ${persons} orang.`,
  ];
  if (kind.needsEligibility) {
    notes.push(
      "Pengakuan kaffarah: tidak mampu memerdekakan hamba atau berpuasa dua bulan berturut-turut."
    );
  }
  notes.push(
    "Pengakuan kaffarah: mewakilkan pertubuhan membeli dan mengagihkan makanan kepada orang miskin bagi pihak pembayar."
  );
  return { ok: true, kind, units, persons, totalSen: persons * KAFFARAH_RATE_SEN, notes };
}
