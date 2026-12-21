"use client";

import { useEffect } from "react";
import {
  captureUtmParams,
  captureClickIds,
  captureAttribution,
} from "@/lib/utm";

/**
 * Mounted once in the site layout: captures utm_* and Google Ads click ids
 * (gclid/gbraid/wbraid), plus the referrer and fbclid, on every page load.
 */
export function UtmCapture() {
  useEffect(() => {
    captureUtmParams();
    captureClickIds();
    captureAttribution();
  }, []);
  return null;
}
