/**
 * UTM (utm_source / utm_medium / utm_campaign / utm_term / utm_content)
 * capture for donation attribution. Last-touch: whenever a visitor lands
 * with utm params in the URL, they replace whatever was stored before.
 * Visits with no utm params leave the existing attribution untouched, so
 * navigating internal pages before donating doesn't wipe it.
 */

export interface UtmParams {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
}

const STORAGE_KEY = "fidyah_utm";
const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

function parseUtmFromSearch(search: string): UtmParams | null {
  const params = new URLSearchParams(search);
  const hasAny = UTM_KEYS.some((key) => params.get(key));
  if (!hasAny) return null;

  return {
    utm_source: params.get("utm_source") ?? "",
    utm_medium: params.get("utm_medium") ?? "",
    utm_campaign: params.get("utm_campaign") ?? "",
    utm_term: params.get("utm_term") ?? "",
    utm_content: params.get("utm_content") ?? "",
  };
}

/** Capture utm_* params from the current URL into localStorage, if present. */
export function captureUtmParams(): void {
  if (typeof window === "undefined") return;
  const parsed = parseUtmFromSearch(window.location.search);
  if (!parsed) return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // localStorage unavailable (private mode, disabled storage, etc).
  }
}

/** Read the currently stored attribution for this browser, if any. */
export function getStoredUtm(): UtmParams | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UtmParams;
  } catch {
    return null;
  }
}

/**
 * Google Ads click identifiers, kept separately from UTM because they arrive
 * independently: auto-tagging appends `gclid` (or `gbraid`/`wbraid` for iOS
 * app/web traffic) whether or not utm_* are present. Storing them enables
 * offline conversion import back to Google Ads — matching a conversion that is
 * only confirmed later (e.g. a manual bank transfer) to the original ad click.
 */
export interface ClickIds {
  gclid: string;
  gbraid: string;
  wbraid: string;
  /** When the click was seen (ms). 0 = unknown. */
  gclidAt?: number;
}

/**
 * Click ids older than this are dropped. Google Ads stops accepting a click
 * for conversion import after about 90 days, and Meta's own `_fbc` cookie
 * lasts 90 days, so an older id would only mislabel a later, unrelated visit.
 */
export const CLICK_ID_TTL_DAYS = 90;
const DAY_MS = 86_400_000;

/** Whether a click seen at `at` (ms) is still within the window. */
export function isClickFresh(at: number, now: number = Date.now()): boolean {
  return at > 0 && now - at <= CLICK_ID_TTL_DAYS * DAY_MS;
}

const CLICK_STORAGE_KEY = "fidyah_click_ids";
const CLICK_KEYS = ["gclid", "gbraid", "wbraid"] as const;

function parseClickIdsFromSearch(search: string): ClickIds | null {
  const params = new URLSearchParams(search);
  const hasAny = CLICK_KEYS.some((key) => params.get(key));
  if (!hasAny) return null;

  return {
    gclid: params.get("gclid") ?? "",
    gbraid: params.get("gbraid") ?? "",
    wbraid: params.get("wbraid") ?? "",
    gclidAt: Date.now(),
  };
}

/** Capture Google Ads click ids from the current URL into localStorage. */
export function captureClickIds(): void {
  if (typeof window === "undefined") return;
  const parsed = parseClickIdsFromSearch(window.location.search);
  if (!parsed) return;

  try {
    window.localStorage.setItem(CLICK_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // localStorage unavailable (private mode, disabled storage, etc).
  }
}

/**
 * Read the stored Google Ads click ids for this browser, if any and still
 * fresh. A value saved before click times were recorded has no time: it gets
 * one now, so it expires 90 days from today instead of never.
 */
export function getStoredClickIds(): ClickIds | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CLICK_STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as ClickIds;
    if (!stored.gclidAt) {
      stored.gclidAt = Date.now();
      window.localStorage.setItem(CLICK_STORAGE_KEY, JSON.stringify(stored));
    }
    if (!isClickFresh(stored.gclidAt)) {
      window.localStorage.removeItem(CLICK_STORAGE_KEY);
      return null;
    }
    return stored;
  } catch {
    return null;
  }
}

/**
 * Where the visitor came from, for payments that carry no UTM: the external
 * page they arrived from, the page they landed on, and Meta's `fbclid`.
 * Last-touch like UTM: a fresh external arrival replaces the stored one, an
 * internal click does not.
 */
export interface Attribution {
  fbclid: string;
  /** When the fbclid was seen (ms), needed to build a Meta `_fbc` value. */
  fbclidAt: number;
  referrer: string;
  firstPage: string;
}

const ATTRIBUTION_KEY = "fidyah_attribution";

/** Hosts that are part of paying, not a source of visitors. */
const IGNORED_REFERRER_HOSTS = /(^|\.)(chip-in\.asia|billplz\.com|bayarcash\.com)$/i;

/**
 * The external page a visitor arrived from, as origin + path (no query: a
 * search results page can carry what the person typed). Empty for no
 * referrer, our own pages, and the payment gateway the payer returns from.
 */
export function parseReferrer(referrer: string, ownHost: string): string {
  if (!referrer) return "";
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  const host = url.hostname.toLowerCase();
  const own = ownHost.toLowerCase().replace(/^www\./, "");
  if (host.replace(/^www\./, "") === own) return "";
  if (IGNORED_REFERRER_HOSTS.test(host)) return "";
  return `${url.origin}${url.pathname}`.slice(0, 200);
}

/** Capture the referrer, landing page and fbclid for this visit, if it is a new touch. */
export function captureAttribution(): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const fbclid = params.get("fbclid") ?? "";
  const referrer = parseReferrer(document.referrer, window.location.hostname);
  const isNewTouch = Boolean(fbclid || referrer);
  if (!isNewTouch) return;

  const previous = getStoredAttribution();
  const next: Attribution = {
    fbclid: fbclid || previous?.fbclid || "",
    fbclidAt: fbclid ? Date.now() : previous?.fbclidAt || 0,
    referrer,
    firstPage: window.location.pathname.slice(0, 200),
  };
  try {
    window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
  } catch {
    // localStorage unavailable (private mode, disabled storage, etc).
  }
}

export function getStoredAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Attribution;
    // An old fbclid would only mislabel a later visit; keep the referrer.
    if (stored.fbclid && !isClickFresh(stored.fbclidAt)) {
      return { ...stored, fbclid: "", fbclidAt: 0 };
    }
    return stored;
  } catch {
    return null;
  }
}
