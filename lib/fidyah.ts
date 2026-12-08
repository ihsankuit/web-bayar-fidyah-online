import { getKaffarahKind } from "@/lib/kaffarah";
/**
 * Fidyah domain logic.
 *
 * Fidyah is a compensation (in the form of staple food, typically one cupak
 * / secupak of rice per missed day, or its monetary value) paid by those who
 * are unable to fast during Ramadan and cannot make up (qada') the fast.
 *
 * In Malaysia the monetary rate is set per state (negeri) based on the current
 * price of a cupak of rice. Where a person delays their qada' past the
 * following Ramadan, the fidyah compounds for each year of delay.
 *
 * The default rate below (RM4.00 / day) reflects the current baseline rate used
 * by several state religious authorities. Administrators can override the
 * effective rate from the admin dashboard (see `site_settings.fidyah_rate_sen`).
 */

export const DEFAULT_FIDYAH_RATE_SEN = 400; // RM4.00 per day

export type FidyahCategoryId =
  | "uzur_tua"
  | "sakit_kronik"
  | "hamil_menyusu"
  | "lewat_qada"
  | "meninggal_dunia"
  | "lain";

export interface FidyahCategory {
  id: FidyahCategoryId;
  title: string;
  description: string;
}

/** The recognised categories of people who owe fidyah. */
export const FIDYAH_CATEGORIES: FidyahCategory[] = [
  {
    id: "uzur_tua",
    title: "Warga emas / uzur",
    description:
      "Golongan tua yang tidak mampu berpuasa dan tiada harapan untuk mengqada' puasa.",
  },
  {
    id: "sakit_kronik",
    title: "Sakit berpanjangan",
    description:
      "Pesakit kronik yang disahkan doktor tidak berupaya berpuasa dan tiada harapan sembuh.",
  },
  {
    id: "hamil_menyusu",
    title: "Ibu hamil & menyusu",
    description:
      "Wanita yang meninggalkan puasa kerana bimbangkan keselamatan diri atau anak.",
  },
  {
    id: "lewat_qada",
    title: "Lewat qada' puasa",
    description:
      "Mereka yang melewatkan qada' puasa sehingga masuk Ramadan berikutnya tanpa keuzuran.",
  },
  {
    id: "meninggal_dunia",
    title: "Bagi pihak si mati",
    description:
      "Waris membayar bagi pihak si mati yang meninggalkan puasa dan sempat untuk mengqada'.",
  },
  {
    id: "lain",
    title: "Lain-lain",
    description: "Keadaan lain yang mewajibkan pembayaran fidyah.",
  },
];

/** What a receipt or admin list needs to name a category. */
export interface CategoryInfo {
  id: string;
  title: string;
  description: string;
}

/**
 * Any category a donation can carry: the fidyah ones, and the kaffarah kinds
 * (which are paid on their own page, not through the fidyah form).
 */
export function getCategory(id: string): CategoryInfo | undefined {
  const fidyah = FIDYAH_CATEGORIES.find((c) => c.id === id);
  if (fidyah) return fidyah;
  const kaffarah = getKaffarahKind(id);
  return kaffarah
    ? { id: kaffarah.id, title: kaffarah.title, description: "" }
    : undefined;
}

/**
 * Default illustrations for the "Siapa Yang Wajib Membayar Fidyah?" cards on
 * the landing page. Admins can override these per-category (single image)
 * from Dashboard > Laman Utama; until they do, these ship as-is.
 * hamil_menyusu gets two images side by side (pregnant + breastfeeding).
 */
export const DEFAULT_CATEGORY_IMAGES: Partial<Record<FidyahCategoryId, string[]>> = {
  uzur_tua: ["/kategori/warga-emas.webp"],
  sakit_kronik: ["/kategori/uzur-sakit.webp"],
  hamil_menyusu: ["/kategori/hamil.webp", "/kategori/menyusu.webp"],
  lewat_qada: ["/kategori/lewat-qada.webp"],
  meninggal_dunia: ["/kategori/meninggal-dunia.webp"],
};

export interface QadaFidyahSituation {
  situation: string;
  kenaQada: boolean;
  kenaFidyah: boolean;
}

/** Reference table of common situations and whether qada' and/or fidyah is owed. */
export const QADA_FIDYAH_SITUATIONS: QadaFidyahSituation[] = [
  {
    situation:
      "Orang tua yang sudah tidak mampu berpuasa kerana lemah & uzur",
    kenaQada: false,
    kenaFidyah: true,
  },
  {
    situation: "Orang sakit namun tiada harapan sembuh",
    kenaQada: false,
    kenaFidyah: true,
  },
  {
    situation: "Orang sakit tidak berpanjangan lalu berbuka kerana sakitnya",
    kenaQada: true,
    kenaFidyah: false,
  },
  {
    situation:
      "Orang sakit tidak berpanjangan lalu berbuka dan tidak sempat menggantikan puasa sebelum Ramadan tahun berikutnya",
    kenaQada: true,
    kenaFidyah: true,
  },
  {
    situation: "Orang yang musafir berbuka kerana musafirnya",
    kenaQada: true,
    kenaFidyah: false,
  },
  {
    situation:
      "Orang yang musafir berbuka kerana musafirnya namun tidak sempat menggantikan puasa sebelum Ramadan tahun berikutnya",
    kenaQada: true,
    kenaFidyah: true,
  },
  {
    situation: "Perempuan yang haid",
    kenaQada: true,
    kenaFidyah: false,
  },
  {
    situation:
      "Perempuan yang haid namun tidak sempat menggantikan puasa sebelum Ramadan tahun berikutnya",
    kenaQada: true,
    kenaFidyah: true,
  },
  {
    situation:
      "Perempuan yang hamil atau sedang menyusukan anak namun bimbang akan keselamatan anak yang dikandung atau yang sedang disusukan",
    kenaQada: true,
    kenaFidyah: true,
  },
  {
    situation:
      "Perempuan yang hamil atau sedang menyusukan anak namun bimbang akan keselamatan dirinya ketika berpuasa",
    kenaQada: true,
    kenaFidyah: false,
  },
  {
    situation:
      "Perempuan yang meninggalkan puasa kerana hamil atau sedang menyusukan anak namun tidak sempat menggantikan puasa sebelum Ramadan tahun berikutnya",
    kenaQada: true,
    kenaFidyah: true,
  },
  {
    situation: "Orang yang sengaja meninggalkan puasa",
    kenaQada: true,
    kenaFidyah: false,
  },
  {
    situation:
      "Orang yang sengaja meninggalkan puasa namun tidak sempat menggantikan puasa sebelum Ramadan tahun berikutnya",
    kenaQada: true,
    kenaFidyah: true,
  },
];

export interface FidyahCalculationInput {
  /** Number of missed fasting days. */
  days: number;
  /**
   * Compounding multiplier for delayed qada'. 1 = paid on time. A value of 2
   * means one Ramadan was missed before qada', and so on. Kept simple: the
   * final amount is days * rate * multiplier.
   */
  multiplier?: number;
  /** Rate per day, in sen. Defaults to the baseline rate. */
  rateSen?: number;
}

export interface FidyahCalculationResult {
  days: number;
  multiplier: number;
  rateSen: number;
  totalSen: number;
}

export function calculateFidyah({
  days,
  multiplier = 1,
  rateSen = DEFAULT_FIDYAH_RATE_SEN,
}: FidyahCalculationInput): FidyahCalculationResult {
  const safeDays = Math.max(0, Math.floor(days || 0));
  const safeMultiplier = Math.max(1, Math.floor(multiplier || 1));
  const totalSen = safeDays * safeMultiplier * rateSen;
  return {
    days: safeDays,
    multiplier: safeMultiplier,
    rateSen,
    totalSen,
  };
}

/** Malaysian states, for the payer form. */
export const NEGERI = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "W.P. Kuala Lumpur",
  "W.P. Labuan",
  "W.P. Putrajaya",
] as const;

export type Negeri = (typeof NEGERI)[number];
