-- Official WhatsApp agihan updates: the values shared by a whole distribution,
-- and each recipient's payment date, so a failed send can be retried.
-- Safe to run repeatedly (idempotent). Run once in Supabase SQL Editor.
-- The app keeps working before this runs: the update is sent, but cannot be
-- retried from the history page.
alter table public.fidyah_distributions
  add column if not exists template_params jsonb;
alter table public.fidyah_distribution_recipients
  add column if not exists paid_on text;
