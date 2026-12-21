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
