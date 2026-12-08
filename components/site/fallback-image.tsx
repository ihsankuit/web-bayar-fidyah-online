"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A photo that survives the image optimiser failing.
 *
 * Photos come from phones and from Supabase Storage, so the optimiser can time
 * out, refuse or hit a quota, and then the page shows a broken image. When the
 * optimised request fails, the original file is loaded directly instead
 * (heavier, but it shows); only if that fails too is a quiet placeholder drawn
 * rather than a broken-image icon with alt text.
 *
 * Fills its parent, which must be `relative` and sized (an aspect ratio, say).
 */
export function FallbackImage({
  src,
  alt,
  sizes,
  className,
  priority = false,
  unoptimized = false,
}: {
  src: string;
  alt: string;
  /** What the layout needs, so the optimiser sends a right-sized file. */
  sizes: string;
  className?: string;
  priority?: boolean;
  /**
   * Serve the file as it is, skipping the optimiser. For files we ship in
   * public/ that are already the right size: nothing to gain, and it keeps
   * them working when the optimiser is unavailable.
   */
  unoptimized?: boolean;
}) {
  const [stage, setStage] = useState<"optimised" | "original" | "failed">(
    "optimised"
  );

  if (stage === "failed") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
        <ImageOff className="h-6 w-6" aria-hidden />
        <span className="text-xs">Gambar tidak dapat dimuatkan</span>
      </div>
    );
  }
  if (stage === "original") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={cn("absolute inset-0 h-full w-full", className)}
        onError={() => setStage("failed")}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={unoptimized}
      className={className}
      onError={() => setStage("original")}
    />
  );
}
