-- 042: two more answers for "which activities interest you the most" on the beta sign-up form (Jim 2026-12-30):
-- saving my own places, creating my own routes.
-- Paste into the Supabase SQL Editor and run once, after 041_beta_signup_activities.sql. Running it again is harmless.
-- Until it is run, a sign-up that ticks one of the two new answers is refused.

alter table public.beta_signups drop constraint if exists beta_signups_activities_check;
alter table public.beta_signups add constraint beta_signups_activities_check
  check (activities <@ array['places', 'routes', 'hill-climbs', 'free-drive', 'own-places', 'own-routes']);
