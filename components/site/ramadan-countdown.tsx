"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { MoonStar } from "lucide-react";

import {
  malaysiaTodayKey,
  ramadanStatus,
} from "@/lib/ramadan-countdown";

function subscribe(onChange: () => void) {
  // Re-check every minute so the number flips at midnight Malaysia time
  // without the visitor reloading.
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

/**
 * Days until Ramadan. The page is cached, so the server only supplies the
 * dates; the day count itself is worked out here from the visitor's clock
 * (read as a Malaysia date), which keeps it right however old the cached page
 * is. Renders nothing when Ramadan is far off.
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
    subscribe,
    () => malaysiaTodayKey(),
    () => serverTodayKey
  );
  const status = ramadanStatus(today, startKeys);
  if (!status) return null;

  return (
    <div className="border-b border-red-950 bg-red-900 text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <MoonStar className="h-5 w-5 shrink-0 text-yellow-300" />
          {status.kind === "before" ? (
            <p className="text-sm">
              <span className="text-xl font-extrabold text-yellow-300 tabular-nums">
                {status.daysLeft}
              </span>{" "}
              <span className="font-semibold">
                hari lagi menuju Ramadan
              </span>
              <span className="text-white/80">
                {" "}
                (anggaran {startLabel}; tarikh sebenar ikut pengumuman rasmi)
              </span>
            </p>
          ) : (
            <p className="text-sm font-semibold text-yellow-300">
              Ramadan Mubarak. Hari ke-{status.day} Ramadan.
            </p>
          )}
        </div>
        {status.kind === "before" && (
          <Link
            href="#kira"
            className="text-sm font-semibold text-yellow-300 underline underline-offset-4 hover:text-yellow-200"
          >
            Langsaikan fidyah dan qada&apos; sebelum Ramadan
          </Link>
        )}
      </div>
    </div>
  );
}
