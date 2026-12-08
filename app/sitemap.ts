import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/public";
import { SITE_URL } from "@/lib/site-url";
import { RETIRED_BLOG_SLUGS } from "@/lib/blog-redirects";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/tentang-kami`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/kaffarah`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/hubungi`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privasi`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // Dynamically add blog posts
  try {
    const supabase = createClient();
    const { data: posts } = await supabase
      .from("blog_posts")
      .select("slug,updated_at")
      .eq("status", "published")
      // Must match what the article page will actually render: a post whose
      // published_at is in the future (scheduled) or null 404s on the page,
      // so listing it here produces a "submitted URL not found (404)" in
      // Search Console. Only list URLs that resolve to a real 200 page.
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false });

    if (posts) {
      for (const post of posts) {
        // A URL that only 301s is a soft error in Search Console, so retired
        // slugs stay out of the sitemap even if the post is still published.
        if (RETIRED_BLOG_SLUGS.has(post.slug)) continue;
        staticUrls.push({
          url: `${SITE_URL}/blog/${post.slug}`,
          lastModified: post.updated_at ? new Date(post.updated_at) : new Date(),
          changeFrequency: "monthly",
          priority: 0.6,
        });
      }
    }
  } catch {
    // Supabase not configured — return static URLs only
  }

  return staticUrls;
}