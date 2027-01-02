/**
 * A best-guess traffic source for one donation, for the CSV export and for
 * reading "direct" traffic. Order of trust: an explicit utm_source, then a
 * click id, then the referrer, then what the payment itself tells us.
 */

export interface SourceInput {
  utm_source: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  fbclid: string | null;
  fbc: string | null;
  /** When each click was seen (ISO). Used to pick the latest when both exist. */
  gclid_at?: string | null;
  fbclid_at?: string | null;
  referrer: string | null;
  payment_method: string;
}

const REFERRER_RULES: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "Google (organik)"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\.com$/, "Yahoo"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X (Twitter)"],
  [/(^|\.)youtube\.com$/, "YouTube"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(t\.me|telegram\.org)$/, "Telegram"],
];

/** A readable source from an external referrer URL, or null if it has none. */
export function sourceFromReferrer(referrer: string | null): string | null {
  if (!referrer) return null;
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [pattern, label] of REFERRER_RULES) {
    if (pattern.test(host)) return label;
  }
  return `Rujukan: ${host.replace(/^www\./, "")}`;
}

export function trafficSource(d: SourceInput): string {
  if (d.utm_source) return d.utm_source;
  const google = Boolean(d.gclid || d.gbraid || d.wbraid);
  const meta = Boolean(d.fbclid || d.fbc);
  if (google && meta) {
    // Both clicks are on record: the more recent one is the likelier source.
    // Without times (older rows) Google Ads wins, as it always did.
    const g = d.gclid_at ? Date.parse(d.gclid_at) : 0;
    const m = d.fbclid_at ? Date.parse(d.fbclid_at) : 0;
    return m > g ? "Meta (Facebook/Instagram)" : "Google Ads";
  }
  if (google) return "Google Ads";
  if (meta) return "Meta (Facebook/Instagram)";
  const fromReferrer = sourceFromReferrer(d.referrer);
  if (fromReferrer) return fromReferrer;
  // Manual, bank-transfer and API payments are entered without a browser, so
  // having no trace is expected rather than a gap in tracking.
  if (d.payment_method !== "chip") return "Manual / API (tiada jejak)";
  return "Direct";
}

/**
 * Coarse groups for filtering the donations list. trafficSource() gives the
 * exact label; this folds it into the handful of questions an admin asks:
 * "which came from Facebook?", "which from Google ads?", "which found us on
 * their own?".
 */
export type SourceGroup =
  | "meta"
  | "google_ads"
  | "organik"
  | "whatsapp"
  | "lain"
  | "direct"
  | "manual";

export const SOURCE_GROUPS: { key: SourceGroup; label: string }[] = [
  { key: "meta", label: "Facebook / Instagram" },
  { key: "google_ads", label: "Google Ads" },
  { key: "organik", label: "Carian organik" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "lain", label: "Lain-lain" },
  { key: "direct", label: "Direct" },
  { key: "manual", label: "Manual / API" },
];

export function parseSourceGroup(value: string | null | undefined): SourceGroup | null {
  return SOURCE_GROUPS.find((g) => g.key === value)?.key ?? null;
}

/** A utm_source the admin or an ad platform typed, folded into a group. */
function groupFromUtm(source: string, medium: string | null | undefined): SourceGroup {
  const s = source.trim().toLowerCase();
  const m = (medium ?? "").trim().toLowerCase();
  if (/^(google|googleads|google-ads|google_ads|adwords)$/.test(s)) {
    return m === "organic" || m === "seo" ? "organik" : "google_ads";
  }
  if (/^(facebook|fb|instagram|ig|meta|facebook\.com|instagram\.com|m\.facebook\.com|l\.facebook\.com)$/.test(s)) {
    return "meta";
  }
  if (/(whatsapp|^wa$|chatbot)/.test(s)) return "whatsapp";
  if (/^(organic|bing|yahoo|duckduckgo|ddg)$/.test(s)) return "organik";
  return "lain";
}

export function sourceGroup(
  d: SourceInput & { utm_medium?: string | null }
): SourceGroup {
  if (d.utm_source) return groupFromUtm(d.utm_source, d.utm_medium);

  const google = Boolean(d.gclid || d.gbraid || d.wbraid);
  const meta = Boolean(d.fbclid || d.fbc);
  if (google && meta) {
    const g = d.gclid_at ? Date.parse(d.gclid_at) : 0;
    const m = d.fbclid_at ? Date.parse(d.fbclid_at) : 0;
    return m > g ? "meta" : "google_ads";
  }
  if (google) return "google_ads";
  if (meta) return "meta";

  const fromReferrer = sourceFromReferrer(d.referrer);
  if (fromReferrer) {
    if (/^(Google \(organik\)|Bing|DuckDuckGo|Yahoo)$/.test(fromReferrer)) return "organik";
    if (fromReferrer === "Facebook" || fromReferrer === "Instagram") return "meta";
    if (fromReferrer === "WhatsApp") return "whatsapp";
    return "lain";
  }
  if (d.payment_method !== "chip") return "manual";
  return "direct";
}
