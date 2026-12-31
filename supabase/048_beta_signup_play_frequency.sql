-- 048: one more answer on the beta sign-up form (Jim 2026-12-31): how often they play Microsoft Flight Simulator.
-- Paste into the Supabase SQL Editor and run once, after 046_beta_signup_road_types.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names this column is refused.

alter table public.beta_signups
  add column if not exists play_frequency text not null default '';

alter table public.beta_signups drop constraint if exists beta_signups_play_frequency_check;
alter table public.beta_signups add constraint beta_signups_play_frequency_check
  check (play_frequency in ('', 'daily', 'few-a-week', 'weekly', 'few-a-month', 'rarely'));

grant insert (play_frequency) on public.beta_signups to authenticated;
