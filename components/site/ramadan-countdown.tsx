"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";

import {
  malaysiaTodayKey,
  ramadanStatus,
  splitCountdown,
  startOfDayMs,
} from "@/lib/ramadan-countdown";

function subscribe(onChange: () => void) {
  // Tick every second so the seconds run. The snapshot is whole seconds, so
  // React only re-renders when the number actually changes.
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}

function Unit({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "main" | "accent";
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 md:flex-row md:items-baseline md:gap-1.5">
      <span
        className={
          "text-3xl font-extrabold leading-none tabular-nums md:text-5xl " +
          (tone === "accent" ? "text-sky-300" : "text-white")
        }
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-xs text-white/70 md:text-sm">{label}</span>
    </div>
  );
}

/**
 * A live countdown to Ramadan in a navy bar above the header.
 *
 * The page is cached, so the server supplies only the dates and the moment it
 * rendered; the numbers are then driven by the visitor's clock. Renders
 * nothing when Ramadan is far off, and switches to a greeting while it is
 * running.
 */
export function RamadanCountdown({
  startKeys,
  serverNow,
  startLabel,
}: {
  /** 1 Ramadan of the current and next year, "YYYY-MM-DD". */
  startKeys: string[];
  /** When the page was rendered (ms), used until the browser takes over. */
  serverNow: number;
  /** Display date of the next Ramadan, e.g. "8 Feb 2027". */
  startLabel: string;
}) {
  const nowSec = useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 1000),
    () => Math.floor(serverNow / 1000)
  );
  const now = nowSec * 1000;

  const status = ramadanStatus(malaysiaTodayKey(new Date(now)), startKeys);
  if (!status) return null;

  const parts =
    status.kind === "before"
      ? splitCountdown(startOfDayMs(status.startKey) - now)
      : null;

  // The site's own deep blue (--primary-strong in light mode), fixed so the
  // bar keeps white text in dark mode too.
  return (
    <div className="bg-[oklch(0.38_0.18_258)] text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-2.5 px-4 py-3 md:grid-cols-[auto_1fr_auto] md:gap-8">
        <div>
          {status.kind === "before" ? (
            <>
              <p className="text-base font-extrabold leading-tight tracking-tight sm:text-lg md:whitespace-nowrap md:text-xl">
                Selesaikan fidyah sebelum Ramadan
              </p>
              <p className="text-sm text-white/75">Dijangka {startLabel}</p>
            </>
          ) : (
            <>
              <p className="text-base font-extrabold leading-tight tracking-tight sm:text-lg md:whitespace-nowrap md:text-xl">
                Ramadan Mubarak
              </p>
              <p className="text-sm text-white/75">
                Hari ke-{status.day} Ramadan
              </p>
            </>
          )}
        </div>

        {parts && (
          <div
            className="grid grid-cols-4 gap-2 rounded-lg bg-white/10 py-2 md:flex md:items-baseline md:gap-x-5 md:rounded-none md:bg-transparent md:py-0 md:justify-center"
            role="timer"
            aria-label={`${parts.days} hari ${parts.hours} jam ${parts.minutes} minit lagi menuju Ramadan`}
          >
            <Unit value={parts.days} label="hari" tone="main" />
            <Unit value={parts.hours} label="jam" tone="main" />
            <Unit value={parts.minutes} label="minit" tone="main" />
            <Unit value={parts.seconds} label="saat" tone="accent" />
          </div>
        )}

        <div className="md:justify-self-end">
          <Link
            href="#kira"
            className="flex w-full items-center justify-center rounded-lg border-2 border-white/70 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 md:inline-flex md:w-auto"
          >
            {status.kind === "before" ? "Kira fidyah" : "Bayar fidyah"}
          </Link>
        </div>
      </div>
    </div>
  );
}
