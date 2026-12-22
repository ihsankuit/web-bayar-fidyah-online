"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";

import {
  malaysiaTodayKey,
  ramadanStatus,
} from "@/lib/ramadan-countdown";

const DISMISS_KEY = "fidyah_ramadan_banner_dismissed";
const DISMISS_EVENT = "fidyah-ramadan-banner";

function subscribeClock(onChange: () => void) {
  // Re-check every minute so the number flips at midnight Malaysia time
  // without the visitor reloading.
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

function subscribeDismiss(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(DISMISS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DISMISS_EVENT, onChange);
  };
}

function readDismissed(): string {
  try {
    return window.localStorage.getItem(DISMISS_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * A scrolling notice bar counting down to Ramadan, above the site header.
 *
 * The page is cached, so the server only supplies the dates; the day count is
 * worked out here from the visitor's clock (read as a Malaysia date), which
 * keeps it right however old the cached page is. Renders nothing when Ramadan
 * is far off. The text scrolls and pauses on hover; with reduced motion it
 * stays still and wraps instead. A visitor who closes it does not see it again
 * until the message changes (the next Ramadan, or Ramadan itself starting).
 */
export function RamadanCountdown({
  startKeys,
  serverTodayKey,
  startLabel,
}: {
  /** 1 Ramadan of the current and next year, "YYYY-MM-DD". */
  startKeys: string[];
  serverTodayKey: string;
  /** Display date of the next Ramadan, e.g. "8 Feb 2027". */
  startLabel: string;
}) {
  const today = useSyncExternalStore(
    subscribeClock,
    () => malaysiaTodayKey(),
    () => serverTodayKey
  );
  const dismissed = useSyncExternalStore(subscribeDismiss, readDismissed, () => "");

  const status = ramadanStatus(today, startKeys);
  if (!status) return null;

  const messageKey =
    status.kind === "before" ? `before:${status.startKey}` : "during";
  if (dismissed === messageKey) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, messageKey);
    } catch {
      // Storage unavailable: it will simply show again next visit.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  }

  const items =
    status.kind === "before"
      ? [
          <span key="count">
            <strong className="font-extrabold text-yellow-300 tabular-nums">
              {status.daysLeft}
            </strong>{" "}
            hari lagi menuju Ramadan{" "}
            <span className="text-white/75">
              (anggaran {startLabel}; tarikh sebenar ikut pengumuman rasmi)
            </span>
          </span>,
          <span key="qada">
            Gandaan lewat qada&apos; bertambah satu apabila Ramadan baharu
            bermula.
          </span>,
          <Link
            key="cta"
            href="#kira"
            className="font-bold text-yellow-300 underline underline-offset-4 hover:text-yellow-200"
          >
            Langsaikan fidyah dan qada&apos; sebelum Ramadan
          </Link>,
        ]
      : [
          <span key="day">
            Ramadan Mubarak.{" "}
            <strong className="font-extrabold text-yellow-300">
              Hari ke-{status.day}
            </strong>{" "}
            Ramadan.
          </span>,
          <Link
            key="cta"
            href="#kira"
            className="font-bold text-yellow-300 underline underline-offset-4 hover:text-yellow-200"
          >
            Tunaikan fidyah anda sekarang
          </Link>,
        ];

  // The list is rendered twice so the loop has no gap; the copy is hidden
  // from assistive tech and from reduced-motion users, who get one static row.
  const row = (copy: boolean) => (
    <ul
      aria-hidden={copy || undefined}
      className={
        "flex shrink-0 items-center gap-10 pr-10 text-sm " +
        (copy ? "motion-reduce:hidden" : "")
      }
    >
      {items.map((item, i) => (
        <li key={i} className="whitespace-nowrap motion-reduce:whitespace-normal">
          {item}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="border-b border-blue-950 bg-blue-800 text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-amber-400 px-2.5 py-1 text-xs font-bold text-blue-950">
          <Megaphone className="h-3.5 w-3.5" />
          INFO
        </span>
        <div className="ramadan-marquee-wrap min-w-0 flex-1 overflow-hidden">
          <div className="ramadan-marquee flex w-max motion-reduce:w-auto motion-reduce:flex-wrap">
            {row(false)}
            {row(true)}
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup pemberitahuan"
          className="shrink-0 rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
