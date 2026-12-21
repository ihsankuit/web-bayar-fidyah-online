-- Where a payer came from, for payments with no UTM: Meta's click id, the
-- external page they arrived from, and the first page they landed on.
-- Safe to run repeatedly (idempotent). Run once in Supabase SQL Editor.
-- The app keeps working before this runs: it saves the payment without these.
alter table public.donations add column if not exists fbclid     text;
alter table public.donations add column if not exists referrer   text;
alter table public.donations add column if not exists first_page text;

-- When each click was seen, so the later of a Google and a Meta click wins.
alter table public.donations add column if not exists gclid_at   timestamptz;
alter table public.donations add column if not exists fbclid_at  timestamptz;
