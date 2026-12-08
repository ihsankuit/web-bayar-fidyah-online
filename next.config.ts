import type { NextConfig } from "next";

import { BLOG_REDIRECTS } from "./lib/blog-redirects";

/**
 * Allow next/image to load from the Supabase Storage public bucket. The
 * hostname is derived from NEXT_PUBLIC_SUPABASE_URL when available; otherwise
 * any *.supabase.co host is permitted.
 */
function supabaseHostname(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
}

const host = supabaseHostname();

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Server Actions cap request bodies at 1MB by default. The gallery admin
    // uploads images (up to 10MB each) and now supports selecting several at
    // once, so raise the limit to fit a reasonable bulk upload in one request.
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },
  images: {
    // WebP only. AVIF is smaller but far slower to encode, and on a large
    // phone photo it can run past the optimiser's time limit and leave a
    // broken image.
    formats: ["image/webp"],
    // Uploaded photos have timestamped names and never change, so an
    // optimised copy can be kept for a month instead of being rebuilt.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      host
        ? { protocol: "https", hostname: host }
        : { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "**.supabase.in" },
    ],
  },
  /**
   * Permanent redirects from the retired duplicate articles into the one
   * that survived. Handled here rather than in the page so they still work
   * when the database is unreachable, and so the old URL never renders.
   */
  async redirects() {
    return [
      ...Object.entries(BLOG_REDIRECTS).map(([from, to]) => ({
        source: `/blog/${from}`,
        destination: `/blog/${to}`,
        permanent: true,
      })),
      // The share image used to live at /opengraph-image (a file convention
      // with an automatic hash). Old links and cached previews still ask for
      // it, so send them to the current, versioned one.
      {
        source: "/opengraph-image",
        destination: "/og?v=3",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        // Advertise the REST API docs to crawlers/agents per RFC 8288.
        source: "/",
        headers: [
          {
            key: "Link",
            value: '</docs/api-reference.md>; rel="service-doc"',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
