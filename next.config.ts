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

/**
 * Security headers sent on every response. These are the ones that cannot
 * break the page: none restricts which scripts, styles or images load.
 *
 * The CSP here is deliberately partial. It blocks framing by other sites,
 * <base> hijacking and plugins, but sets no script-src: the site runs GTM,
 * GA4, the Meta pixel and inline JSON-LD, and a strict script policy has to be
 * trialled in Report-Only against those first or it would silently kill
 * tracking and checkout.
 */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  // Do not advertise the framework in every response.
  poweredByHeader: false,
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
    // Serve AVIF/WebP (smaller than PNG/JPEG) where the browser supports it.
    // Do not narrow this casually: the optimiser's cache is keyed by format,
    // so changing it discards every already-optimised copy, and if the
    // optimiser is unavailable at that moment nothing can be regenerated and
    // the images break.
    formats: ["image/avif", "image/webp"],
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
      { source: "/:path*", headers: SECURITY_HEADERS },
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
