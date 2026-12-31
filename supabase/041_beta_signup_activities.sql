-- 041: one more answer on the beta sign-up form (Jim 2026-12-30): "which activities interest you the most"
-- (Places, Routes, Hill Climbs, free driving).
-- Paste into the Supabase SQL Editor and run once, after 040_beta_signup_locations.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names this column is refused.

alter table public.beta_signups
  add column if not exists activities text[] not null default '{}';

alter table public.beta_signups drop constraint if exists beta_signups_activities_check;
alter table public.beta_signups add constraint beta_signups_activities_check
  check (activities <@ array['places', 'routes', 'hill-climbs', 'free-drive']);

grant insert (activities) on public.beta_signups to authenticated;
