-- Read-only: where do the "direct" donations really come from?
-- "Direct" here means utm_source is empty. Run each query in the Supabase
-- SQL Editor and send the results back. Nothing changes any data.

-- 1) Share of "direct" by month and payment method. Manual, bank-transfer and
--    API/bot payments are entered without a browser, so they can never carry a
--    UTM: a rise in those alone raises "direct".
select
  to_char(date_trunc('month', created_at), 'YYYY-MM') as month,
  payment_method,
  count(*)                                              as donations,
  count(*) filter (where coalesce(utm_source, '') = '') as direct,
  round(100.0 * count(*) filter (where coalesce(utm_source, '') = '') / count(*), 0) as direct_pct
from public.donations
where status = 'paid'
group by 1, 2
order by 1 desc, 2;

-- 2) What the "direct" web payments (CHIP) can still tell us.
select
  case
    when coalesce(gclid, gbraid, wbraid, '') <> '' then 'Google Ads (click id, no UTM)'
    when coalesce(fbc, '') <> ''                   then 'Meta ad click (_fbc cookie)'
    when coalesce(fbp, '') <> ''                   then 'Meta pixel seen, no ad click'
    else 'No signal: organic search, typed URL, shared link or blocked tracking'
  end as likely_source,
  count(*) as donations
from public.donations
where status = 'paid'
  and payment_method = 'chip'
  and coalesce(utm_source, '') = ''
  and created_at > now() - interval '90 days'
group by 1
order by 2 desc;

-- 3) Which page the "direct" payers paid from (the form's page, from the
--    request Referer), with any query string kept.
select
  regexp_replace(coalesce(landing_url, '(none)'), '^https?://[^/]+', '') as page,
  count(*) as donations
from public.donations
where status = 'paid'
  and payment_method = 'chip'
  and coalesce(utm_source, '') = ''
  and created_at > now() - interval '90 days'
group by 1
order by 2 desc
limit 25;

-- 4) The sources that ARE tagged, for comparison.
select utm_source, utm_medium, count(*) as donations
from public.donations
where status = 'paid'
  and coalesce(utm_source, '') <> ''
  and created_at > now() - interval '90 days'
group by 1, 2
order by 3 desc;
