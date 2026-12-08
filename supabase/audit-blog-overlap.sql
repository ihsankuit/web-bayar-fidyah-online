-- Read-only audit of blog articles for thin or overlapping content.
-- Paste each query into the Supabase SQL Editor and send back the results.
-- Nothing here changes data.

-- 1) Every article: length, status and SEO fields. Under ~600 words is thin;
--    two articles with the same seo_title / near-identical titles overlap.
select
  slug,
  status,
  published_at::date                                      as published,
  array_length(regexp_split_to_array(trim(content), '\s+'), 1) as words,
  title,
  seo_title,
  length(coalesce(seo_description, ''))                   as desc_len
from public.blog_posts
order by status, published_at desc nulls last;

-- 2) The H2 headings of each published article. Two articles that share most
--    headings are answering the same questions and compete for one query.
select
  slug,
  string_agg(substring(line from 4), ' | ' order by ord) as headings
from public.blog_posts,
     lateral regexp_split_to_table(content, E'\n') with ordinality as t(line, ord)
where status = 'published' and line like '## %'
group by slug
order by slug;

-- 3) Articles nothing links to: no other article or page points at them, which
--    is the usual reason Google parks a URL under "Discovered, not indexed".
select p.slug
from public.blog_posts p
where p.status = 'published'
  and not exists (
    select 1 from public.blog_posts o
    where o.slug <> p.slug and o.content like '%/blog/' || p.slug || '%'
  )
order by p.slug;
