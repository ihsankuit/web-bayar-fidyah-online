/**
 * Database types mirroring the Supabase schema in `supabase/schema.sql`.
 * Kept hand-written (rather than generated) so the app builds without a live
 * database connection. Regenerate with `supabase gen types typescript` if you
 * prefer the generated version.
 */

export type DonationStatus = "pending" | "paid" | "failed";
/**
 * chip: online via the gateway. manual: the payer chose bank transfer on the
 * site. qr / bank_transfer: a payment already made outside the site (DuitNow
 * QR or a transfer, typically handled by the WhatsApp chatbot) and recorded
 * over the REST API for staff to confirm.
 */
export type PaymentMethod = "chip" | "manual" | "qr" | "bank_transfer";
export type PostStatus = "draft" | "published";

export interface Donation {
  id: string;
  reference: string;
  chip_purchase_id: string | null;
  payment_method: PaymentMethod;
  proof_of_payment_path: string | null;
  payer_name: string;
  payer_email: string;
  payer_phone: string | null;
  negeri: string | null;
  category: string;
  days: number;
  multiplier: number;
  rate_sen: number;
  amount_sen: number;
  message: string | null;
  status: DonationStatus;
  paid_at: string | null;
  created_at: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  /** Google Ads click ids for offline conversion import. */
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  /** Conversion attribution captured from the payer's browser at submission time. */
  ga_client_id: string | null;
  fbp: string | null;
  fbc: string | null;
  client_ip: string | null;
  user_agent: string | null;
  /** Set once the server-side GA4/Facebook conversion has been fired. */
  conversion_sent_at: string | null;
  landing_url: string | null;
  /** Meta click id, and where the visitor came from (external page / first page on our site). */
  fbclid: string | null;
  referrer: string | null;
  first_page: string | null;
  /** When the Google / Meta click was seen in the browser, for picking the latest touch. */
  gclid_at: string | null;
  fbclid_at: string | null;
  /** Upsell campaign accepted at checkout (combined into the same payment). */
  upsell_accepted: boolean;
  upsell_title: string | null;
  upsell_amount_sen: number;
  /** Manual follow-up reminders sent for an unpaid/failed payment. */
  followup_count: number;
  last_followup_at: string | null;
  /**
   * How a lewat qada' total was reached, one entry per missed year. Null for
   * every other category and for payments made before this existed — their
   * working, if any, is in `message`. Optional because the column is added
   * by a migration, so a row read before it runs simply lacks the key.
   */
  qada_breakdown?: QadaBreakdownRow[] | null;
  /**
   * The caller's key for a REST-created manual payment, so a retried request
   * returns the same record. Optional: the column is added by a migration.
   */
  idempotency_key?: string | null;
  /**
   * When the sender says they paid (REST-created manual payments). Not
   * `paid_at`, which means "confirmed" and is only set by staff.
   */
  claimed_paid_at?: string | null;
}

/** One missed Ramadan within a lewat qada' donation. */
export interface QadaBreakdownRow {
  hijri_year: number;
  /** "2025 (1446H)", frozen at payment time so a receipt never changes. */
  label: string;
  days: number;
  /** Ramadans that had begun since, when the payment was made. */
  multiplier: number;
  subtotal_sen: number;
  /**
   * Set when the payer asked for no multiplier (cannot afford it): the real
   * multiplier for this year, which was not charged. `multiplier` then holds
   * what was charged, at most 1.
   */
  waived_multiplier?: number;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  status: PostStatus;
  author: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  /** Per-article SEO overrides; fall back to title/excerpt when empty. */
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
}

export interface MediaAsset {
  id: string;
  path: string;
  url: string;
  filename: string;
  content_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

export interface ActivityLogEntry {
  id: string;
  actor: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

/** A fidyah distribution update sent to paid donors via WhatsApp (Murpati). */
export interface FidyahDistribution {
  id: string;
  message: string;
  image_url: string | null;
  /** Null when the blast targeted an imported contact list only. */
  date_from: string | null;
  date_to: string | null;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  created_by: string;
  created_at: string;
  /** Official WhatsApp only: the values shared by every recipient. */
  template_params: {
    date: string;
    location: string;
    amount: string;
    beneficiaries: string;
  } | null;
}

/**
 * A saved agihan message template. `message` may contain variable tags —
 * {{nama}}, {{jumlah}}, {{hari}}, {{kategori}}, {{negeri}} — substituted
 * per-recipient at send time.
 */
export interface AgihanTemplate {
  id: string;
  name: string;
  message: string;
  created_at: string;
}

export type FidyahDistributionRecipientStatus = "sent" | "failed";

/** Whether a blast recipient came from a donation record or an imported list. */
export type FidyahDistributionRecipientSource = "donation" | "import";

/**
 * Per-recipient WhatsApp send result for a fidyah distribution update. The
 * amount_sen/days/category/negeri fields are a snapshot of the variable-tag
 * values resolved at send time, reused as-is on retry.
 */
export interface FidyahDistributionRecipient {
  id: string;
  distribution_id: string;
  name: string;
  phone: string;
  status: FidyahDistributionRecipientStatus;
  error: string | null;
  amount_sen: number;
  days: number;
  category: string | null;
  negeri: string | null;
  source: FidyahDistributionRecipientSource;
  /** Official WhatsApp only: their latest payment date, as shown in the message. */
  paid_on: string | null;
  created_at: string;
}

export type GalleryType = "image" | "video";

/** A public distribution-update timeline entry (Admin -> Update Agihan). */
export interface AgihanUpdate {
  id: string;
  title: string | null;
  location: string | null;
  caption: string | null;
  /** Up to 4 photos. */
  image_urls: string[];
  storage_paths: string[];
  /** Legacy single-image fields (pre-multi-image); read as a fallback. */
  image_url?: string | null;
  storage_path?: string | null;
  happened_on: string; // date (YYYY-MM-DD)
  sort_order: number;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  type: GalleryType;
  title: string | null;
  image_url: string | null;
  youtube_id: string | null;
  storage_path: string | null;
  sort_order: number;
  created_at: string;
}

export interface SiteSetting {
  key: string;
  value: Record<string, unknown>;
  updated_at: string;
}

/** Editable landing page content stored under the `landing` settings key. */
export interface LandingContent {
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  hero_cta: string;
  /** Optional soft background image behind the hero section. */
  hero_image_url: string;
  /** Explainer video (YouTube URL or id). Empty hides the video section. */
  video_url: string;
  video_title: string;
  /** Autoplay the video. Browsers only allow autoplay while muted, so an
   *  autoplaying video starts silent with an unmute control. */
  video_autoplay: boolean;
  about_title: string;
  about_body: string;
  hukum_title: string;
  hukum_body: string;
  hadith_arabic: string;
  hadith_meaning: string;
  hadith_source: string;
  fidyah_rate_sen: number;
  stats: { label: string; value: string }[];
  faqs: { question: string; answer: string }[];
  footer_note: string;
  /** Bank account details shown for the manual bank transfer payment method. */
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  /** DuitNow/bank QR shown alongside the account details. Hidden when empty. */
  bank_qr_image_url: string;
  /**
   * WhatsApp number (with country code, e.g. 60123456789) for the floating
   * "chat with admin" button. Empty hides the button.
   */
  whatsapp_number: string;
  /** Greeting shown in the WhatsApp bubble. Empty uses a default. */
  whatsapp_greeting: string;
  /**
   * Per-category overrides for the "Siapa Yang Wajib Membayar Fidyah?"
   * cards, keyed by FidyahCategoryId (see lib/fidyah.ts). Any field left
   * unset falls back to the hardcoded default (title/description) or the
   * shipped illustration (image_url).
   */
  category_content: Record<
    string,
    { title?: string; description?: string; image_url?: string }
  >;
}

/** Upsell campaign offered at checkout, stored under the `upsell` settings key. */
export interface UpsellSettings {
  enabled: boolean;
  title: string;
  description: string;
  /** Default/suggested amount — the payer can adjust it in the popup. */
  amount_sen: number;
  /** Poster image shown in the popup (uploaded via Admin > Media, URL pasted here). */
  poster_image_url: string;
  accept_label: string;
  skip_label: string;
}

/**
 * One step in the follow-up sequence — "Susulan 1", "Susulan 2" and so on.
 * Chasing an unpaid fidyah twice with the identical wording reads like a
 * bot, so each step carries its own tone: a gentle nudge, then an offer of
 * help, then a final note that closes the matter politely.
 *
 * Text may contain variable tags — {{nama}}, {{rujukan}}, {{jumlah}},
 * {{hari}}, {{kategori}}, {{pautan}} — substituted per payer at send time.
 */
export interface FollowUpStage {
  /** Shown on the step selector, e.g. "Susulan 1 — Peringatan lembut". */
  name: string;
  whatsapp_message: string;
  email_subject: string;
  email_body: string;
}

/**
 * Follow-up templates, stored under the `followup` settings key. The step
 * matching how many reminders a payer has already had is preselected in the
 * Susulan dialog; admins can pick a different one, and can still edit the
 * text per-send without changing what's saved here.
 */
export interface FollowUpSettings {
  stages: FollowUpStage[];
}

/**
 * Notification sent the moment a payment settles, stored under the
 * `payment_success` settings key. The email always carries the itemised
 * breakdown (that part is data, not copy) — only the subject and the intro
 * paragraph above it are editable. Text may contain variable tags:
 * {{nama}}, {{rujukan}}, {{jumlah}}, {{hari}}, {{kategori}}, {{tarikh}},
 * {{resit}}.
 */
export interface PaymentSuccessSettings {
  email_subject: string;
  email_intro: string;
  email_attach_pdf: boolean;
  whatsapp_enabled: boolean;
  whatsapp_message: string;
  whatsapp_attach_pdf: boolean;
}
