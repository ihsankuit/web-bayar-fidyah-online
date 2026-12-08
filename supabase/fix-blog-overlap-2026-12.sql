-- =====================================================================
--  Blog overlap fixes, December 2026 (from the Search Console audit).
--
--  1. fidyah-untuk-si-mati is the surviving URL for the "fidyah for the
--     deceased" topic, but it was only 369 words while the article that
--     redirects into it (fidyah-untuk-orang-meninggal) was 831. Move the
--     better body onto the surviving slug.
--  2. Take the retired articles out of circulation. The redirects in
--     lib/blog-redirects.ts already handle the URLs.
--  3. Point any internal link at the final URL, not through a redirect.
--
--  Run top to bottom in the Supabase SQL Editor. Idempotent. Retired posts
--  are set to draft, not deleted, so each step can be reversed.
-- =====================================================================

-- 1) Move the longer body onto the surviving slug (keeps its title, SEO
--    fields and published date). Only if the source is the longer one.
update public.blog_posts as keeper set
  content = retired.content,
  excerpt = coalesce(nullif(trim(retired.excerpt), ''), keeper.excerpt),
  cover_image = coalesce(retired.cover_image, keeper.cover_image),
  updated_at = now()
from public.blog_posts as retired
where keeper.slug  = 'fidyah-untuk-si-mati'
  and retired.slug = 'fidyah-untuk-orang-meninggal'
  and array_length(regexp_split_to_array(trim(retired.content), '\s+'), 1)
    > array_length(regexp_split_to_array(trim(keeper.content), '\s+'), 1);

-- 2) Retire the duplicates.
update public.blog_posts
set status = 'draft'
where slug in (
  'orang-meninggal',
  'fidyah-untuk-orang-meninggal',
  'kadar-fidyah-2025',
  'cara-kira-fidyah'
);

-- 3) Our own links go straight to the destination. Longer slug first.
update public.blog_posts
set content = replace(content, '/blog/fidyah-untuk-orang-meninggal', '/blog/fidyah-untuk-si-mati')
where content like '%/blog/fidyah-untuk-orang-meninggal%';
update public.blog_posts
set content = replace(content, '/blog/orang-meninggal', '/blog/fidyah-untuk-si-mati')
where content like '%/blog/orang-meninggal%';
update public.blog_posts
set content = replace(content, '/blog/kadar-fidyah-2025', '/blog/kadar-fidyah-2026')
where content like '%/blog/kadar-fidyah-2025%';
update public.blog_posts
set content = replace(content, '/blog/cara-kira-fidyah', '/blog/kadar-fidyah-2026')
where content like '%/blog/cara-kira-fidyah%';

-- Check: the two survivors must be published, or the redirects 404.
select slug, status, published_at,
       array_length(regexp_split_to_array(trim(content), '\s+'), 1) as words
from public.blog_posts
where slug in ('fidyah-untuk-si-mati', 'kadar-fidyah-2026', 'fidyah-vs-qada');
