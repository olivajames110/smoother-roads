-- 043: the "own places / own routes" question on the beta sign-up form becomes "what do you plan on using Street GPS for"
-- (Jim 2026-12-30), shown when Street GPS is ticked: turn-by-turn navigation, saving locations, creating routes.
-- One more allowed value ('gps-nav') in the same column.
-- Paste into the Supabase SQL Editor and run once, after 042_beta_signup_own_activities.sql. Running it again is harmless.
-- Until it is run, a sign-up that ticks "Turn-by-turn navigation" is refused.

alter table public.beta_signups drop constraint if exists beta_signups_activities_check;
alter table public.beta_signups add constraint beta_signups_activities_check
  check (activities <@ array['places', 'routes', 'hill-climbs', 'free-drive', 'own-places', 'own-routes', 'gps-nav']);
